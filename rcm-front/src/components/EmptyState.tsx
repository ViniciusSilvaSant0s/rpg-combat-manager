import characterIcon from '../assets/icons/IconGodotNode/white/icon_character.png'
import swordIcon from '../assets/icons/IconGodotNode/white/icon_sword.png'

type Props = { icon: 'character' | 'sword'; title: string; description: string }

export default function EmptyState({ icon, title, description }: Props) {
  const image = icon === 'character' ? characterIcon : swordIcon

  return <div className="flex min-h-64 flex-1 flex-col items-center justify-center px-6 py-12 text-center">
    <span aria-hidden="true" className="block size-28 bg-[#b89459] opacity-80 [mask-position:center] [mask-size:contain] [mask-repeat:no-repeat] [image-rendering:pixelated]" style={{ maskImage: `url(${image})` }} />
    <p className="mt-6 text-xl text-[#f2d184]">{title}</p>
    <p className="mt-2 text-[#cbb995]">{description}</p>
  </div>
}
