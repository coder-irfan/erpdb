'use client'

import { parseDatabaseContractMetadata } from '@/utils/databaseContractMetadata'

import WebsiteContractsTable from '../WebsiteContractsTable'

const DatabaseContractsTable = props => (
  <WebsiteContractsTable
    {...props}
    websiteDictionary={props.databaseDictionary}
    parseMetadata={parseDatabaseContractMetadata}
    variant='database'
  />
)

export default DatabaseContractsTable
