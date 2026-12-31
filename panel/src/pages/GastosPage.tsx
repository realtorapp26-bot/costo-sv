import { CreditoIaCard } from '../components/CreditoIaCard';
import { ConsolaVercel } from '../components/GastoVercel';

export function GastosPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-2xl font-bold text-navy">Gastos</h1>
        <p className="text-sm text-slate-500">Lo que cuesta tener tus webs funcionando.</p>
      </div>
      <ConsolaVercel />
      <CreditoIaCard />
    </div>
  );
}
