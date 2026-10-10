'use client'

import GraphicDesignContractDrawer from './drawers/GraphicDesignContractDrawer'
import GraphicDesignContractPrintModal from './GraphicDesignContractPrintModal'
import GraphicDesignContractsTable from './tables/GraphicDesignContractsTable'
import WebsiteContractsView from './WebsiteContractsView'

const GraphicDesignContractsView = ({ graphicDictionary, ...props }) => (
  <WebsiteContractsView
    {...props}
    technicalDictionary={graphicDictionary}
    serviceTypeValue='GRAPHIC_DESIGN'
    statsVariant='graphic'
    labelOptionCategory='GRAPHIC_DESIGN_DELIVERABLE'
    DrawerComponent={GraphicDesignContractDrawer}
    TableComponent={GraphicDesignContractsTable}
    PrintComponent={GraphicDesignContractPrintModal}
  />
)

export default GraphicDesignContractsView
