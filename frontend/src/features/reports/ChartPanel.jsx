import BarList from '../../components/ui/BarList.jsx'
import Panel from '../../components/ui/Panel.jsx'

/** A bar chart in a panel, or `emptyText` when every value is zero. */
export default function ChartPanel({ title, description, items, emptyText, ...options }) {
  const isEmpty = items.length === 0 || (!options.max && items.every(({ value }) => value === 0))

  return (
    <Panel title={title} description={description}>
      {isEmpty ? (
        <p className="p-5 text-ink-muted">{emptyText}</p>
      ) : (
        <BarList items={items} {...options} />
      )}
    </Panel>
  )
}
