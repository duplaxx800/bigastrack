export default function DescriptionList({ items, columns = 2 }) {
  return (
    <dl className={`grid gap-x-8 gap-y-4 text-sm ${columns === 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}`}>
      {items.map((item) => (
        <div key={item.label}>
          <dt className="text-slate-500">{item.label}</dt>
          <dd className="mt-0.5 font-medium text-slate-900">{item.value ?? '—'}</dd>
        </div>
      ))}
    </dl>
  )
}
