import { useEffect, useRef, useState, type FormEvent } from 'react'
import { firebaseAuth } from '../auth/firebase'
import { api } from '../services/api'
import dialogIcon from '../assets/icons/IconGodotNode/white/icon_dialog.png'

const uiCredits = [
  ['Raven Fantasy Icons', 'https://clockworkraven.itch.io/raven-fantasy-icons'],
  ['Icon Godot Node', 'https://pixel-boy.itch.io/icon-godot-node'],
  ['Basic Pixel Health Bar and Scroll Bar', 'https://bdragon1727.itch.io/basic-pixel-health-bar-and-scroll-bar'],
  ['MGS1 Fonts', 'https://gleeson.itch.io/mgs1-fonts'],
] as const

function Credits() {
  const dialog = useRef<HTMLDialogElement>(null)
  const feedbackDialog = useRef<HTMLDialogElement>(null)
  const [feedbackState, setFeedbackState] = useState('')
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)
  const sendAnotherButton = useRef<HTMLButtonElement>(null)
  const feedbackTitleInput = useRef<HTMLInputElement>(null)
  const focusNewForm = useRef(false)

  useEffect(() => {
    if (sent) sendAnotherButton.current?.focus()
    else if (focusNewForm.current) {
      focusNewForm.current = false
      feedbackTitleInput.current?.focus()
    }
  }, [sent])

  async function sendFeedback(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const user = firebaseAuth().currentUser
    if (!user) { setFeedbackState('Entre na sua conta para enviar feedback.'); return }
    const form = event.currentTarget
    const data = new FormData(form)
    setBusy(true); setFeedbackState('')
    try {
      const response = await api.post('/feedback', { title: data.get('title'), description: data.get('description'), type: data.get('type') }, await user.getIdToken())
      if (!response.ok) throw new Error()
      setSent(true)
    } catch { setFeedbackState('Não foi possível enviar. Tente novamente.') }
    finally { setBusy(false) }
  }
  const linkClass = 'text-[#e5be76] underline underline-offset-4 hover:text-[#f8df9d] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#f8df9d]'

  return <>
    <div className="fixed right-3 bottom-3 z-30 flex items-center gap-3 rounded-sm border border-[#745a39] bg-[#1e150e]/95 px-3 py-2 text-xs text-[#f1dfbd] shadow-lg">
      <span className="font-bold tracking-[0.15em] text-[#e5be76]">BETA</span>
      <button
        type="button"
        title="Enviar feedback"
        aria-label="Enviar feedback"
        className="cursor-pointer transition-transform duration-150 hover:scale-110 motion-reduce:transition-none"
        onClick={() => { setFeedbackState(''); setSent(false); feedbackDialog.current?.showModal() }}
      >
        <img src={dialogIcon} alt="" className="size-5" />
      </button>
      <button type="button" className="cursor-pointer underline underline-offset-4 hover:text-[#f8df9d] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#f8df9d]" onClick={() => dialog.current?.showModal()}>Créditos</button>
    </div>
    <dialog ref={feedbackDialog} aria-labelledby="feedback-title" onCancel={event => { if (busy) event.preventDefault() }} className="m-auto w-[calc(100%-2rem)] max-w-lg border border-[#c79a4e] bg-[#1e150e] p-6 text-[#f5e4ba] backdrop:bg-black/75">
      {sent ? (
        <div className="grid gap-5">
          <h2 id="feedback-title" role="status" className="text-2xl">Feedback enviado!</h2>
          <div className="flex flex-wrap justify-end gap-3">
            <button type="button" onClick={() => feedbackDialog.current?.close()}>Sair</button>
            <button ref={sendAnotherButton} type="button" className="border border-[#a87939] bg-[#49331e] px-4 py-2" onClick={() => { focusNewForm.current = true; setSent(false) }}>Enviar outro</button>
          </div>
        </div>
      ) : (
      <form className="grid gap-4" onSubmit={sendFeedback}><h2 id="feedback-title" className="text-2xl">Enviar feedback</h2>
        <fieldset disabled={busy} className="grid min-w-0 gap-4 disabled:opacity-60">
        <label>Tipo<select name="type" className="block w-full border border-[#8a6a38] bg-[#100c09] p-2"><option value="improvement">Sugestão de melhoria</option><option value="bug">Bug</option></select></label>
        <label>Título<input ref={feedbackTitleInput} name="title" required maxLength={255} className="block w-full border border-[#8a6a38] bg-[#100c09] p-2" /></label>
        <label>Descrição<textarea name="description" required maxLength={10000} className="block w-full border border-[#8a6a38] bg-[#100c09] p-2" /></label>
        </fieldset>
        {busy && <p role="status" className="flex items-center gap-2"><span aria-hidden="true" className="size-4 rounded-full border-2 border-current border-r-transparent motion-safe:animate-spin" />Enviando feedback…</p>}
        {feedbackState && <p role="alert">{feedbackState}</p>}
        <div className="flex justify-end gap-3"><button type="button" disabled={busy} onClick={() => feedbackDialog.current?.close()}>Cancelar</button><button className="border border-[#a87939] bg-[#49331e] px-4 py-2 disabled:opacity-60" disabled={busy} type="submit">{busy ? 'Enviando…' : 'Enviar'}</button></div>
      </form>
      )}
    </dialog>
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
