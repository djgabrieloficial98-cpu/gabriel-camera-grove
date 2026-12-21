import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import type { Camera } from "@/lib/camera-schema";
import { removeCamera } from "@/lib/cameras.functions";
import { toast } from "sonner";
export function DeleteCamera({
  camera,
  onClose,
  authorized,
}: {
  camera: Camera | null;
  onClose: () => void;
  authorized: boolean;
}) {
  const qc = useQueryClient();
  const remove = useServerFn(removeCamera);
  const mutation = useMutation({
    mutationFn: remove,
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["monitor"] });
      toast.success("Câmera excluída.");
      onClose();
    },
    onError: (e) => toast.error(e.message),
  });
  return (
    <AlertDialog
      open={!!camera}
      onOpenChange={(v) => {
        if (!v && !mutation.isPending) onClose();
      }}
    >
      <AlertDialogContent className="bg-card rounded-xl w-[calc(100%-32px)]">
        <AlertDialogHeader>
          <AlertDialogTitle>Excluir {camera?.name}?</AlertDialogTitle>
          <AlertDialogDescription>
            A câmera e suas credenciais serão removidas permanentemente do painel. Esta ação não
            pode ser desfeita.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={mutation.isPending}>Cancelar</AlertDialogCancel>
          <Button
            disabled={mutation.isPending}
            onClick={() => {
              if (!authorized) {
                toast.error("Entre no painel como administrador para excluir câmeras.");
                return;
              }
              if (camera) mutation.mutate({ data: { id: camera.id } });
            }}
          >
            {mutation.isPending ? "Excluindo…" : "Excluir câmera"}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
