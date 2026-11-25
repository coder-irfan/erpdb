import assert from 'node:assert/strict'

import { sanitizeContractTemplateHtml } from '../src/utils/contractTemplateHtml'

const sample = `
  <h2 style="line-height:1.8;text-align:justify">
    <span style="font-family:Georgia;font-size:20px;font-weight:700">Heading</span>
  </h2>
  <p style="line-height:1.6;margin-inline-start:1.5rem">Paragraph</p>
  <blockquote data-contract-note="true">Important note</blockquote>
  <table><tbody><tr><td style="padding-top:16px;padding-bottom:12px;text-align:center">Cell</td></tr></tbody></table>
`

const result = sanitizeContractTemplateHtml(sample)

assert.match(result, /<h2 style="line-height:1\.8;text-align:justify">/)
assert.match(result, /font-family:Georgia/)
assert.match(result, /font-size:20px/)
assert.match(result, /font-weight:700/)
assert.match(result, /margin-inline-start:1\.5rem/)
assert.match(result, /data-contract-note="true"/)
assert.match(result, /padding-top:16px/)
assert.match(result, /padding-bottom:12px/)
assert.match(result, /text-align:center/)

console.log('Contract template rich-text preservation checks passed.')
