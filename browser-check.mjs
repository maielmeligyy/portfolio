import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {extname, resolve, sep} from 'node:path'
import {once} from 'node:events'
import {promisify} from 'node:util'
import {execFile} from 'node:child_process'
import assert from 'node:assert/strict'

const scenarios = {
  '': () => {
    document.querySelector('[data-group="Vision"]').click()
    return document.querySelectorAll('.entry:not([hidden])').length === 3
  },
  'agent-diplomats': () => {
    document.forms[0].elements.veto.value = '100'
    document.forms[0].requestSubmit()
    return document.querySelector('output').textContent === 'No agreement'
  },
  'contract-compiler': () => {
    document.forms[0].elements.noticeMonths.value = '2'
    document.forms[0].requestSubmit()
    return document.querySelector('output').textContent === '£1,200.00'
  },
  'truth-meter': () => {
    document.forms[0].elements.topic.value = 'authors'
    document.forms[0].requestSubmit()
    return document.querySelectorAll('#rows tr').length === 16
  },
  'real-estate-suite': get => {
    get('language').click()
    get('crm').click()
    return document.documentElement.dir === 'rtl' && !get('pipeline').hidden && get('finder').hidden
  },
  'feelify-2': get => {
    const mood = get('moods').children[1]
    mood.click()
    return get('title').textContent === mood.textContent && get('tracks').children.length > 0
  },
  'autovision': scoreFrame,
  'driveguard': scoreFrame,
  'silent-speech': switchModes,
  'pan-whisperer': switchModes
}

function scoreFrame(get) {
  get('step').click()
  if (!get('time').textContent.startsWith('0.1')) return false
  get('mark').click()
  if (!get('report').textContent.startsWith('1 labeled')) return false
  get('undo').click()
  get('reset').click()
  return get('time').textContent.startsWith('0.0') && get('report').textContent.startsWith('0 labeled')
}

function switchModes(get) {
  get('personal').click()
  if (get('personal').getAttribute('aria-pressed') !== 'true') return false
  get('demo').click()
  return get('personal').getAttribute('aria-pressed') === 'false' && get('choices').children.length > 1
}

const types = {'.mjs':'text/javascript','.js':'text/javascript','.html':'text/html','.css':'text/css','.wav':'audio/wav'}
const base = resolve('.')
const server = createServer(async (request, response) => {
  const path = new URL(request.url, 'http://localhost').pathname
  const filename = resolve(base, '.' + path)
  const type = types[extname(filename)]
  if (!filename.startsWith(base + sep) || !type) return response.writeHead(404).end()
  try {
    let data = await readFile(filename)
    if (type === 'text/html') {
      const name = path.split('/')[1] === 'apps' ? path.split('/')[2] : ''
      const probe = `<script>
        window.addEventListener('load', () => {
          try {
            const success = (${scenarios[name]})(id => document.getElementById(id))
            document.body.dataset.check = success ? 'passed' : 'failed'
          } catch (error) {
            document.body.dataset.check = error.message
          }
        })
      </script>`
      data = data.toString().replace('</html>', () => probe + '</html>')
    }
    response.writeHead(200, {'Content-Type': type + (type === 'audio/wav' ? '' : '; charset=utf-8')})
    response.end(data)
  } catch {
    response.writeHead(404).end()
  }
})
server.listen(0, '127.0.0.1')
await once(server, 'listening')
try {
  for (const name of Object.keys(scenarios)) {
    const page = (name ? '/apps/' + name : '') + '/index.html'
    const url = 'http://127.0.0.1:' + server.address().port + page
    const {stdout} = await promisify(execFile)(process.env.CHROME || 'google-chrome', [
      '--headless', '--disable-background-networking', '--no-first-run', '--disable-sync',
      '--deny-permission-prompts', '--disable-media-stream', '--dump-dom', url
    ], {timeout:30000, maxBuffer:4000000})
    const state = stdout.match(/<body[^>]*data-check="([^"]*)"/)?.[1]
    assert.equal(state, 'passed', page + ' reported ' + state)
    console.log('PASS',page)
  }
} finally {
  server.close()
}
