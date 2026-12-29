import { practice } from './practice.ts'
import { Link, paths } from './router.tsx'

export function PricesPage() {
  return (
    <div className="page narrow">
      <h1>Cennik</h1>
      <p className="lead">{practice.pricesNote}</p>
      <dl className="prices">
        {practice.prices.map(({ name, price }) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{price}</dd>
          </div>
        ))}
      </dl>
      <Link href={paths.booking} className="cta">Umów wizytę</Link>
    </div>
  )
}

export function RemotePage() {
  return (
    <div className="page narrow">
      <h1>O terapii zdalnej</h1>
      <p className="lead">{practice.remote.intro}</p>
      <ol className="steps">
        {practice.remote.steps.map((step) => <li key={step}>{step}</li>)}
      </ol>
      <Link href={paths.booking} className="cta">Umów wizytę</Link>
    </div>
  )
}
