import { lazy, Suspense, type ComponentType } from 'react'
import { ModulePageSkeleton } from '@/components/student/dashboard-v2/ModulePageSkeleton'

type DynamicOptions = {
  loading?: () => React.ReactNode
  ssr?: boolean
}

type Loader<T extends object> = () => Promise<{ default: ComponentType<T> } | ComponentType<T>>

function defaultLoadingFallback() {
  return <ModulePageSkeleton className="min-h-[280px]" />
}

export default function dynamic<T extends object>(
  loader: Loader<T>,
  options?: DynamicOptions,
) {
  const LazyComponent = lazy(async () => {
    const mod = await loader()
    if (typeof mod === 'function') {
      return { default: mod as ComponentType<T> }
    }
    if ('default' in mod) {
      return mod as { default: ComponentType<T> }
    }
    return { default: mod as unknown as ComponentType<T> }
  })

  const Component = LazyComponent as ComponentType<T>
  return function DynamicComponent(props: T) {
    const fallback = options?.loading ? options.loading() : defaultLoadingFallback()
    return (
      <Suspense fallback={fallback}>
        <Component {...props} />
      </Suspense>
    )
  }
}
