import { useState, useMemo } from 'react'
import { Plus, PencilSimple, Trash, Folder, FolderOpen, Tag, CaretDown, CaretRight } from '@phosphor-icons/react'
import { getCategories, createCategory, updateCategory, deleteCategory } from '@/lib/api'
import type { CategoryNode } from '@/types'
import { useAsync } from '@/hooks/useAsync'
import { Button, Card, Input, Modal, Select } from '@/components/ui'
import { cn } from '@/lib/utils'

interface CategoryDraft {
  name: string
  slug: string
  description: string
  icon: string
  imageUrl: string
  parentId: string
  sortOrder: number
  isActive: boolean
}

const emptyDraft = (): CategoryDraft => ({
  name: '',
  slug: '',
  description: '',
  icon: '',
  imageUrl: '',
  parentId: '',
  sortOrder: 0,
  isActive: true,
})

export function CategoriesManagementPage() {
  const categoriesState = useAsync(() => getCategories(true), [])
  const [categories, setCategories] = useState<CategoryNode[]>([])
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set())
  const [modalOpen, setModalOpen] = useState(false)
  const [isEdit, setIsEdit] = useState(false)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [draft, setDraft] = useState<CategoryDraft>(emptyDraft())
  const [actionError, setActionError] = useState<string | null>(null)

  const [prevData, setPrevData] = useState<CategoryNode[] | null>(null)
  if (categoriesState.data && categoriesState.data !== prevData) {
    setPrevData(categoriesState.data)
    setCategories(categoriesState.data)
  }

  // Flatten categories list for parent category dropdown selection
  const flatParents = useMemo(() => {
    return categories.map((c) => ({ label: c.name, value: c.id }))
  }, [categories])

  async function reloadCategories() {
    try {
      const data = await getCategories(true)
      setCategories(data)
    } catch (err) {
      console.error(err)
    }
  }

  function toggleExpand(id: string) {
    setExpandedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function handleOpenAdd() {
    setIsEdit(false)
    setSelectedId(null)
    setDraft(emptyDraft())
    setActionError(null)
    setModalOpen(true)
  }

  function handleOpenEdit(cat: CategoryNode) {
    setIsEdit(true)
    setSelectedId(cat.id)
    setDraft({
      name: cat.name,
      slug: cat.slug,
      description: cat.description ?? '',
      icon: cat.icon ?? '',
      imageUrl: cat.imageUrl ?? '',
      parentId: cat.parentId ?? '',
      sortOrder: cat.sortOrder,
      isActive: cat.isActive,
    })
    setActionError(null)
    setModalOpen(true)
  }

  async function handleToggleActive(cat: CategoryNode) {
    const nextActive = !cat.isActive
    // Optimistic update
    setCategories((prev) =>
      prev.map((c) => {
        if (c.id === cat.id) return { ...c, isActive: nextActive }
        if (c.children) {
          return {
            ...c,
            children: c.children.map((sub) =>
              sub.id === cat.id ? { ...sub, isActive: nextActive } : sub,
            ),
          }
        }
        return c
      }),
    )

    try {
      await updateCategory(cat.id, { isActive: nextActive })
    } catch (err) {
      // Revert on failure
      setCategories((prev) =>
        prev.map((c) => {
          if (c.id === cat.id) return { ...c, isActive: !nextActive }
          if (c.children) {
            return {
              ...c,
              children: c.children.map((sub) =>
                sub.id === cat.id ? { ...sub, isActive: !nextActive } : sub,
              ),
            }
          }
          return c
        }),
      )
      console.error(err)
    }
  }

  async function handleDelete(id: string) {
    if (!confirm('Are you sure you want to delete this category? All its subcategories will be deleted too.')) {
      return
    }

    try {
      await deleteCategory(id)
      await reloadCategories()
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      alert(`Error deleting category: ${msg}`)
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setActionError(null)

    if (!draft.name.trim() || !draft.slug.trim()) {
      setActionError('Name and Slug are required fields.')
      return
    }

    const payload: Partial<CategoryNode> = {
      name: draft.name.trim(),
      slug: draft.slug.trim().toLowerCase().replace(/[^a-z0-9-_]/g, '-'),
      description: draft.description.trim() || null,
      icon: draft.icon.trim() || null,
      imageUrl: draft.imageUrl.trim() || null,
      parentId: draft.parentId || null,
      sortOrder: Number(draft.sortOrder),
      isActive: draft.isActive,
    }

    try {
      if (isEdit && selectedId) {
        await updateCategory(selectedId, payload)
      } else {
        await createCategory(payload)
      }
      setModalOpen(false)
      await reloadCategories()
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      setActionError(msg)
    }
  }

  // Automatically generate slug from name in Draft
  function handleNameChange(name: string) {
    setDraft((prev) => {
      const updates: Partial<CategoryDraft> = { name }
      if (!isEdit) {
        updates.slug = name
          .toLowerCase()
          .replace(/[^a-z0-9\s-]/g, '')
          .replace(/\s+/g, '-')
      }
      return { ...prev, ...updates }
    })
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-fg">Categories</h1>
          <p className="text-sm text-fg-muted">
            Manage your store's nesting taxonomy, display icons, and sort ordering.
          </p>
        </div>
        <Button onClick={handleOpenAdd} className="flex items-center gap-1.5 self-start">
          <Plus weight="bold" className="h-4 w-4" />
          Add Category
        </Button>
      </div>

      <Card className="overflow-hidden border-hairline bg-surface">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-hairline bg-surface-2 text-xs font-semibold uppercase tracking-wider text-fg-subtle">
                <th className="px-6 py-3.5 w-10"></th>
                <th className="px-6 py-3.5">Category Name</th>
                <th className="px-6 py-3.5">Slug</th>
                <th className="px-6 py-3.5 w-32">Sort Order</th>
                <th className="px-6 py-3.5 w-32">Status</th>
                <th className="px-6 py-3.5 w-24 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline">
              {categoriesState.loading ? (
                <tr>
                  <td colSpan={6} className="px-6 py-10 text-center text-sm text-fg-muted">
                    Loading categories...
                  </td>
                </tr>
              ) : categories.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-10 text-center text-sm text-fg-muted">
                    No categories found. Create one to get started.
                  </td>
                </tr>
              ) : (
                categories.map((cat) => {
                  const hasChildren = cat.children && cat.children.length > 0
                  const isExpanded = expandedIds.has(cat.id)

                  return (
                    <div key={cat.id} style={{ display: 'contents' }}>
                      {/* Parent Row */}
                      <tr className="hover:bg-shell/25 transition-colors group">
                        <td className="px-6 py-4">
                          {hasChildren ? (
                            <button
                              onClick={() => toggleExpand(cat.id)}
                              className="text-fg-subtle hover:text-fg rounded p-1 hover:bg-shell"
                            >
                              {isExpanded ? (
                                <CaretDown weight="bold" className="h-4 w-4" />
                              ) : (
                                <CaretRight weight="bold" className="h-4 w-4" />
                              )}
                            </button>
                          ) : (
                            <div className="w-4 h-4 flex items-center justify-center">
                              <Tag className="h-3.5 w-3.5 text-fg-subtle/40" />
                            </div>
                          )}
                        </td>
                        <td className="px-6 py-4 font-semibold text-fg flex items-center gap-2">
                          {hasChildren ? (
                            isExpanded ? (
                              <FolderOpen className="h-4 w-4 text-accent" />
                            ) : (
                              <Folder className="h-4 w-4 text-accent" />
                            )
                          ) : (
                            <Tag className="h-4 w-4 text-fg-subtle" />
                          )}
                          <span>{cat.name}</span>
                        </td>
                        <td className="px-6 py-4 text-sm text-fg-muted">{cat.slug}</td>
                        <td className="px-6 py-4 text-sm text-fg-muted nums">{cat.sortOrder}</td>
                        <td className="px-6 py-4">
                          <button
                            onClick={() => handleToggleActive(cat)}
                            className={cn(
                              'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold transition-colors',
                              cat.isActive
                                ? 'bg-accent/15 text-accent-deep dark:text-accent hover:bg-accent/25'
                                : 'bg-fg-muted/15 text-fg-subtle hover:bg-fg-muted/25',
                            )}
                          >
                            {cat.isActive ? 'Active' : 'Inactive'}
                          </button>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => handleOpenEdit(cat)}
                              aria-label="Edit category"
                              className="rounded-lg p-1.5 text-fg-muted hover:bg-shell hover:text-fg"
                            >
                              <PencilSimple className="h-4 w-4" />
                            </button>
                            <button
                              onClick={() => handleDelete(cat.id)}
                              aria-label="Delete category"
                              className="rounded-lg p-1.5 text-fg-muted hover:bg-shell hover:text-danger"
                            >
                              <Trash className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>

                      {/* Child Rows (Subcategories) */}
                      {isExpanded &&
                        cat.children?.map((sub) => (
                          <tr
                            key={sub.id}
                            className="bg-shell/10 hover:bg-shell/25 transition-colors group"
                          >
                            <td className="px-6 py-3.5"></td>
                            <td className="px-6 py-3.5 text-sm pl-12 text-fg flex items-center gap-2">
                              <Tag className="h-3.5 w-3.5 text-fg-subtle/60" />
                              <span>{sub.name}</span>
                            </td>
                            <td className="px-6 py-3.5 text-sm text-fg-muted">{sub.slug}</td>
                            <td className="px-6 py-3.5 text-sm text-fg-muted nums">{sub.sortOrder}</td>
                            <td className="px-6 py-3.5">
                              <button
                                onClick={() => handleToggleActive(sub)}
                                className={cn(
                                  'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold transition-colors',
                                  sub.isActive
                                    ? 'bg-accent/15 text-accent-deep dark:text-accent hover:bg-accent/25'
                                    : 'bg-fg-muted/15 text-fg-subtle hover:bg-fg-muted/25',
                                )}
                              >
                                {sub.isActive ? 'Active' : 'Inactive'}
                              </button>
                            </td>
                            <td className="px-6 py-3.5 text-right">
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  onClick={() => handleOpenEdit(sub)}
                                  aria-label="Edit category"
                                  className="rounded-lg p-1.5 text-fg-muted hover:bg-shell hover:text-fg"
                                >
                                  <PencilSimple className="h-4 w-4" />
                                </button>
                                <button
                                  onClick={() => handleDelete(sub.id)}
                                  aria-label="Delete category"
                                  className="rounded-lg p-1.5 text-fg-muted hover:bg-shell hover:text-danger"
                                >
                                  <Trash className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                    </div>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Add / Edit Category Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={isEdit ? 'Edit Category' : 'Add New Category'}
        description="Configure the details of this category in the catalog taxonomy."
      >
        <form onSubmit={handleSubmit} className="space-y-4 max-w-md w-full">

          {actionError && (
            <div className="rounded-lg bg-danger/10 p-3 text-sm text-danger">{actionError}</div>
          )}

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-fg-subtle uppercase mb-1.5">Name</label>
              <Input
                value={draft.name}
                onChange={(e) => handleNameChange(e.target.value)}
                placeholder="e.g. Smart Home Devices"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-fg-subtle uppercase mb-1.5">Slug</label>
              <Input
                value={draft.slug}
                onChange={(e) => setDraft((p) => ({ ...p, slug: e.target.value }))}
                placeholder="e.g. smart-home-devices"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-fg-subtle uppercase mb-1.5">
                Parent Category (Optional)
              </label>
              <Select
                options={[{ label: 'None (Top-Level)', value: '' }, ...flatParents.filter(p => p.value !== selectedId)]}
                value={draft.parentId}
                onChange={(e) => setDraft((p) => ({ ...p, parentId: e.target.value }))}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-fg-subtle uppercase mb-1.5">Description</label>
              <textarea
                value={draft.description}
                onChange={(e) => setDraft((p) => ({ ...p, description: e.target.value }))}
                rows={3}
                placeholder="Brief summary of items in this category"
                className="w-full rounded-lg border border-hairline bg-surface px-3 py-2 text-sm focus:border-accent focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-fg-subtle uppercase mb-1.5">
                  Sort Order
                </label>
                <Input
                  type="number"
                  value={draft.sortOrder}
                  onChange={(e) => setDraft((p) => ({ ...p, sortOrder: Number(e.target.value) }))}
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-fg-subtle uppercase mb-1.5">
                  Icon Identifier
                </label>
                <Input
                  value={draft.icon}
                  onChange={(e) => setDraft((p) => ({ ...p, icon: e.target.value }))}
                  placeholder="e.g. Cpu"
                />
              </div>
            </div>

            <label className="flex items-center gap-2 cursor-pointer pt-2">
              <input
                type="checkbox"
                checked={draft.isActive}
                onChange={(e) => setDraft((p) => ({ ...p, isActive: e.target.checked }))}
                className="rounded border-hairline text-accent focus:ring-accent"
              />
              <span className="text-sm text-fg-muted font-medium">This category is active and visible</span>
            </label>
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-hairline">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">
              {isEdit ? 'Save Changes' : 'Create Category'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
