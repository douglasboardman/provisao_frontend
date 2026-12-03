import { Button } from '../ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '../ui/dialog'

export function DetalhesAutenticacao({ campos }: { campos: { rotulo: string; valor: string | null | undefined }[] }) {
  return <Dialog>
    <DialogTrigger asChild>
      <Button type="button" variant="outline" size="sm">Detalhes de autenticação</Button>
    </DialogTrigger>
    <DialogContent>
      <DialogHeader>
        <DialogTitle>Detalhes de autenticação</DialogTitle>
        <DialogDescription>Identificadores para verificar a origem e a integridade dos arquivos.</DialogDescription>
      </DialogHeader>
      <dl className="space-y-3 text-sm">
        {campos.filter(campo => campo.valor).map(({ rotulo, valor }) => <div key={rotulo}>
          <dt className="font-medium">{rotulo}</dt>
          <dd className="break-all font-mono text-xs text-muted-foreground">{valor}</dd>
        </div>)}
      </dl>
    </DialogContent>
  </Dialog>
}
