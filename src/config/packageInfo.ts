import { readFileSync } from 'node:fs'

type PackageJson = {
  name: string
  version: string
}

// src/config et dist/config sont à la même profondeur : le chemin vaut pour les 2.
const packageJson: PackageJson = JSON.parse(
  readFileSync(new URL('../../package.json', import.meta.url), 'utf-8'),
)

export const packageInfo = {
  name: packageJson.name,
  version: packageJson.version,
}
