import { Link, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
export function RouteError({ reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <div className="py-20 text-center">
      <h1 className="text-xl font-semibold">Não foi possível carregar o painel</h1>
      <p className="text-muted-foreground text-sm mt-3 mb-6">
        Confira sua conexão e tente novamente.
      </p>
      <Button
        variant="outline"
        onClick={() => {
          void router.invalidate();
          reset();
        }}
      >
        Tentar novamente
      </Button>
    </div>
  );
}
export function RouteNotFound() {
  return (
    <div className="py-20 text-center">
      <h1 className="text-xl font-semibold">Câmera não encontrada</h1>
      <p className="text-muted-foreground text-sm mt-3 mb-6">
        Ela pode ter sido removida do painel.
      </p>
      <Button variant="outline" asChild>
        <Link to="/">Voltar ao painel</Link>
      </Button>
    </div>
  );
}
