import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { createInterface } from 'node:readline/promises'
import { stdin, stdout } from 'node:process'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const envFile = resolve(root, 'infra/.env')
const stateFile = resolve(root, 'infra/.last-published-tag')
const tagPattern = /^[\w][\w.-]{0,127}$/
const registry = 'ghcr.io/viniciussilvasant0s'
const rl = createInterface({ input: stdin, output: stdout })

function run(command, args, env = process.env) {
  const result = spawnSync(command, args, { cwd: root, stdio: 'inherit', env })
  if (result.error) throw result.error
  if (result.status !== 0) throw new Error(`${command} terminou com código ${result.status ?? 'desconhecido'}.`)
}

function nextTag(tag) {
  return tag.replace(/(\d+)$/, n => String(BigInt(n) + 1n))
}

async function confirm(question, defaultYes = false) {
  const answer = (await rl.question(`${question} ${defaultYes ? '[S/n]' : '[s/N]'}: `)).trim().toLowerCase()
  return answer === '' ? defaultYes : answer === 's' || answer === 'sim'
}

try {
  console.log('\nPreparar imagens para produção\n')
  if (!stdin.isTTY || !stdout.isTTY) throw new Error('Execute este comando em um terminal interativo.')
  if (!existsSync(envFile)) throw new Error('Arquivo infra/.env não encontrado.')
  run('docker', ['version', '--format', '{{.Server.Version}}'])
  run('docker', ['compose', 'version'])
  const previous = existsSync(stateFile) ? readFileSync(stateFile, 'utf8').trim() : (await rl.question('Última versão publicada (consulte a VPS se necessário): ')).trim()
  if (!tagPattern.test(previous)) throw new Error('Versão anterior inválida.')
  const proposed = nextTag(previous)
  console.log(`Última versão informada: ${previous}`)
  const tag = (await rl.question(`Nova versão [${proposed}]: `)).trim() || proposed
  if (!tagPattern.test(tag)) throw new Error('Tag inválida: use letras, números, ponto, hífen ou underline (até 128 caracteres).')
  if (tag === previous) throw new Error('Escolha uma tag diferente da versão anterior.')
  const env = { ...process.env, DOCKER_DEFAULT_PLATFORM: 'linux/amd64', SERVER_IMAGE: `${registry}/rcm-server:${tag}`, MIGRATION_IMAGE: `${registry}/rcm-migrate:${tag}`, WEB_IMAGE: `${registry}/rcm-web:${tag}` }
  console.log(`\nFrontend:   ${env.WEB_IMAGE}\nBackend:    ${env.SERVER_IMAGE}\nMigrations: ${env.MIGRATION_IMAGE}\n`)
  if (!await confirm('Executar testes e gerar as imagens?', true)) { console.log('Operação cancelada.'); process.exitCode = 0 }
  else {
    const npmCli = process.env.npm_execpath
    if (!npmCli) throw new Error('Execute usando npm run publicar-imagens.')
    for (const dir of ['server', 'rcm-front']) {
      for (const script of ['test', 'build']) run(process.execPath, [npmCli, '--prefix', resolve(root, dir), 'run', script])
    }
    const compose = ['compose', '--env-file', envFile, '-f', resolve(root, 'infra/compose.prod.yml'), '--profile', 'tools']
    run('docker', [...compose, 'config', '--quiet'], env)
    run('docker', [...compose, 'build'], env)
    if (!await confirm('Enviar as três imagens privadas ao GitHub Container Registry?')) console.log('Envio cancelado. As imagens continuam apenas neste computador.')
    else {
      for (const image of [env.SERVER_IMAGE, env.MIGRATION_IMAGE, env.WEB_IMAGE]) run('docker', ['push', image], env)
      writeFileSync(stateFile, `${tag}\n`, { mode: 0o600 })
      console.log(`\nImagens enviadas. Versão: ${tag}\nNa VPS: cd /opt/rpg-combat-manager && sh atualizar.sh`)
    }
  }
} catch (error) {
  console.error(`\nOperação interrompida: ${error.message}`)
  process.exitCode = 1
} finally { rl.close() }
