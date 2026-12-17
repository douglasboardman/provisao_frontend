import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { Portal as TooltipPortal } from "@radix-ui/react-tooltip"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "../../lib/utils"
import { observarRotulo } from "./rotulo-botao"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "./tooltip"

const buttonVariants = cva(
  "botao inline-flex max-w-full items-center justify-center gap-2 rounded-md border border-transparent font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "botao-principal bg-primary text-white hover:bg-primary-hover",
        destructive: "bg-destructive text-destructive-foreground hover:bg-destructive/90",
        outline: "border-input bg-white hover:bg-muted hover:text-foreground",
        secondary: "bg-secondary text-secondary-foreground hover:bg-primary hover:text-white",
        ghost: "hover:bg-muted hover:text-primary",
        link: "text-purple underline-offset-4 hover:underline",
      },
      size: {
        default: "min-h-[38px] px-3 py-1.5 text-base",
        sm: "min-h-[31px] rounded px-2 py-1 text-sm",
        lg: "min-h-[48px] px-4 py-2 text-lg",
        icon: "size-[38px]",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean
  compactar?: boolean
}

function separarAcao(children: React.ReactNode) {
  const fragmento = React.isValidElement<React.PropsWithChildren>(children) && children.type === React.Fragment
  const partes = React.Children.toArray(fragmento ? children.props.children : children)
  if (partes.length < 2) return
  const candidato = (item: React.ReactNode) =>
    React.isValidElement(item) && (typeof item.type !== "string" || item.type === "svg")
  const depois = !candidato(partes[0])
  const icone = depois ? partes.pop() : partes.shift()
  if (!candidato(icone)) return
  return { icone, depois, rotulo: partes }
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, compactar = true, children, ...props }, ref) => {
    const Comp = asChild ? Slot : "button"
    const filho = asChild && React.isValidElement<React.PropsWithChildren>(children) ? children : null
    const conteudo = filho ? filho.props.children : children
    const acao = compactar && size !== "icon" && separarAcao(conteudo)
    const rotulo = React.useRef<HTMLSpanElement>(null)
    const [dica, mostrarDica] = React.useState("")
    React.useLayoutEffect(() => {
      if (rotulo.current) return observarRotulo(rotulo.current, () => mostrarDica(""))
    }, [conteudo, compactar, size])

    const itens = acao ? <>
      {!acao.depois && acao.icone}
      <span className="botao-rotulo" ref={rotulo}>{acao.rotulo}</span>
      {acao.depois && acao.icone}
    </> : children
    const botao = (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      >
        {filho && acao ? React.cloneElement(filho, {}, itens) : itens}
      </Comp>
    )
    if (!acao) return botao

    function alternarDica(abrir: boolean) {
      const texto = rotulo.current
      if (!abrir || !texto?.hasAttribute("data-compacto")) return mostrarDica("")
      if (texto.parentElement !== document.activeElement) return mostrarDica(texto.innerText)
      // O foco pode rolar o painel até a ação. O Radix fecha dicas durante a rolagem.
      requestAnimationFrame(() => {
        if (texto.parentElement === document.activeElement && texto.hasAttribute("data-compacto")) {
          mostrarDica(texto.innerText)
        }
      })
    }

    return <TooltipProvider delayDuration={300}>
      <Tooltip open={!!dica} onOpenChange={alternarDica}>
        <TooltipTrigger asChild>{botao}</TooltipTrigger>
        <TooltipPortal><TooltipContent className="max-w-[90vw] text-center">{dica}</TooltipContent></TooltipPortal>
      </Tooltip>
    </TooltipProvider>
  },
)
Button.displayName = "Button"

export { Button, buttonVariants }
