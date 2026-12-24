#!/usr/bin/env node
import { parseArgs } from 'node:util'
import { serveStdio } from '@modelcontextprotocol/server/stdio'
import { createServer, version } from './server.js'
import { findProject } from './save.js'

const { values } = parseArgs({ options: { project: { type: 'string' }, version: { type: 'boolean' }, help: { type: 'boolean' } }, strict: false })
if (values.version) console.log(version)
else if (values.help) console.log('zentiba-icons [--project <folder>]\nMCP server over stdio: add it to your editor, see README.md')
else {
  const project = findProject(typeof values.project === 'string' ? values.project : undefined)
  serveStdio(() => createServer({ project }), { onerror: error => console.error('zentiba-icons:', error.message) })
}
