import path from 'path'

export function getDataDir(userDataPath: string): string {
  return path.join(userDataPath, 'gold-grid-watcher-data')
}

export function getDbPath(userDataPath: string): string {
  return path.join(getDataDir(userDataPath), 'gold-grid-watcher-db.json')
}
