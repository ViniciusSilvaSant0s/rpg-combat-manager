import { useRef } from 'react'

const uiCredits = [
  ['Raven Fantasy Icons', 'https://clockworkraven.itch.io/raven-fantasy-icons'],
  ['Icon Godot Node', 'https://pixel-boy.itch.io/icon-godot-node'],
  ['Basic Pixel Health Bar and Scroll Bar', 'https://bdragon1727.itch.io/basic-pixel-health-bar-and-scroll-bar'],
  ['MGS1 Fonts', 'https://gleeson.itch.io/mgs1-fonts'],
] as const

function Credits() {
  const dialog = useRef<HTMLDialogElement>(null)
  const linkClass = 'text-[#e5be76] underline underline-offset-4 hover:text-[#f8df9d] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#f8df9d]'

  return <>
    <div className="fixed right-3 bottom-3 z-30 flex items-center gap-3 rounded-sm border border-[#745a39] bg-[#1e150e]/95 px-3 py-2 text-xs text-[#f1dfbd] shadow-lg">
      <span className="font-bold tracking-[0.15em] text-[#e5be76]">BETA</span>
      <button type="button" className="cursor-pointer underline underline-offset-4 hover:text-[#f8df9d] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#f8df9d]" onClick={() => dialog.current?.showModal()}>Créditos</button>
    </div>
    <dialog ref={dialog} aria-labelledby="credits-title" className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg overflow-y-auto border border-[#c79a4e] bg-[#1e150e] p-6 text-[#f5e4ba] shadow-2xl backdrop:bg-black/75 sm:p-8">
      <div className="flex items-start justify-between gap-4">
        <h2 id="credits-title" className="font-[family-name:var(--font-display)] text-3xl text-[#f2d184]">Créditos</h2>
        <button type="button" aria-label="Fechar créditos" className="cursor-pointer text-xl text-[#e5be76] hover:text-[#f8df9d] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#f8df9d]" onClick={() => dialog.current?.close()}>×</button>
      </div>
      <p className="mt-6 text-sm text-[#d6c4a2]">Desenvolvedor</p>
      <p className="mt-1 font-semibold">Vinicius Silva dos Santos</p>
      <h3 className="mt-6 text-lg font-semibold text-[#f2d184]">UI</h3>
      <ul className="mt-3 grid gap-3 text-sm">{uiCredits.map(([name, url]) => <li key={url}><a className={linkClass} href={url} target="_blank" rel="noopener noreferrer">{name}</a></li>)}</ul>
      <h3 className="mt-6 text-lg font-semibold text-[#f2d184]">Personagens</h3>
      <p className="mt-3 text-sm"><a className={linkClass} href="https://bdragon1727.itch.io/72-cute-pixel-character" target="_blank" rel="noopener noreferrer">72 Cute Pixel Character</a></p>
    </dialog>
  </>
}

export default Credits
