import { createRoot } from 'react-dom/client'
import '@fontsource-variable/schibsted-grotesk'
import { initMap } from './map/engine'
import { get, useStore } from './store'
import { Readout, MapBar, NavButtons } from './ui/Controls'
import { Panel } from './ui/Panel'
import { SourcesPage } from './ui/Sources'
import './styles.css' // last, so it can override MapLibre's own stylesheet

const theme = () => { document.documentElement.dataset.theme = get().dark ? 'dark' : 'light' }
theme()
useStore.subscribe(theme)

function App() {
  const toast = useStore((s) => s.toast)
  return (
    <>
      <Panel />
      <MapBar />
      <NavButtons />
      <Readout />
      <SourcesPage />
      <div className="toast" role="status" data-on={!!toast}>{toast}</div>
    </>
  )
}

const root = createRoot(document.getElementById('root')!)
try {
  initMap(document.getElementById('map')!)
  root.render(<App />)
} catch (err) {
  console.error(err)
  root.render(<div className="fatal"><h1>Relievo can’t draw the map</h1><p>It needs WebGL 2. Turn on hardware acceleration in your browser settings, or open this page in a current version of Chrome, Safari or Firefox.</p></div>)
}
