// Runs on import. `main.tsx` imports it first, so every module after it, the
// sign-in callback included, reads the slash-less address (./path.ts).
import { unslashLocation } from './path.ts'

unslashLocation()
