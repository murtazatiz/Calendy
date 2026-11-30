/** A quiet placeholder while a view loads. */
export function ViewSkeleton() {
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-6 sm:px-8" aria-busy="true">
      <div className="h-7 w-28 rounded-md bg-line" />
      <div className="mt-6 h-10 w-40 rounded-md bg-line" />
      <div className="h-36 rounded-2xl bg-line" />
    </div>
  );
}
