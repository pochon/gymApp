import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { EmptyState } from '../components/ui/Feedback';
import { buttonStyles } from '../components/ui/Button';

export function NotFoundPage() {
  return (
    <div className="py-10">
      <EmptyState
        icon={<Compass className="size-8" aria-hidden />}
        title="Página no encontrada"
        description="La dirección que abriste no existe o ya no está disponible."
        action={
          <Link to="/" className={buttonStyles('primary', 'md')}>
            Volver al inicio
          </Link>
        }
      />
    </div>
  );
}
