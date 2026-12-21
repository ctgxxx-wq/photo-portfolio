import { startStudio } from '../src/studio-server.js'

const port = Number(process.env.PORT) || 4321
await startStudio({ port, open: !process.argv.includes('--no-open') })
