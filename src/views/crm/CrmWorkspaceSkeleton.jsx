'use client'

import { useEffect, useState } from 'react'

import { createPortal } from 'react-dom'

import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Skeleton from '@mui/material/Skeleton'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableHead from '@mui/material/TableHead'
import TableRow from '@mui/material/TableRow'

const CrmWorkspaceSkeleton = () => {
  const [headerActions, setHeaderActions] = useState(null)

  useEffect(() => {
    setHeaderActions(document.getElementById('crm-workspace-tabs'))
  }, [])

  const tabSkeleton = (
    <div className='grid grid-cols-2 gap-1.5 sm:flex sm:flex-wrap'>
      {Array.from({ length: 4 }, (_, index) => (
        <Skeleton key={index} variant='rounded' className='h-11 w-full sm:w-28' animation='wave' />
      ))}
    </div>
  )

  return (
    <div className='flex flex-col gap-6' aria-busy='true'>
      {headerActions && createPortal(tabSkeleton, headerActions)}

      <div className='no-scrollbar flex w-full snap-x items-center gap-4 overflow-x-auto pb-3 xl:grid xl:grid-cols-3 xl:overflow-visible xl:pb-0'>
        {Array.from({ length: 3 }, (_, index) => (
          <Card
            key={index}
            className='min-w-[300px] snap-start rounded-2xl border border-divider/80 shadow-sm xl:min-w-0'
          >
            <CardContent className='flex min-h-[124px] items-center justify-between gap-4 p-5'>
              <div className='flex-1'>
                <Skeleton width={110} height={18} animation='wave' />
                <Skeleton width={72} height={34} animation='wave' />
              </div>
              <Skeleton variant='rounded' width={48} height={48} className='rounded-xl' animation='wave' />
            </CardContent>
          </Card>
        ))}
      </div>

      <div className='grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-3'>
        {Array.from({ length: 3 }, (_, tableIndex) => (
          <Card
            key={tableIndex}
            className={`h-full overflow-hidden rounded-2xl border border-divider/80 shadow-sm ${tableIndex === 2 ? 'lg:col-span-2 xl:col-span-1' : ''}`}
          >
            <CardContent className='flex items-center justify-between gap-3 border-be border-divider px-5 pb-4 pt-5 sm:px-6'>
              <Skeleton width={96} height={28} animation='wave' />
              <Skeleton variant='rounded' width={72} height={28} animation='wave' />
            </CardContent>
            <div className='hidden overflow-hidden py-3 md:block'>
              <Table size='small'>
                <TableHead>
                  <TableRow>
                    {Array.from({ length: 4 }, (_, columnIndex) => (
                      <TableCell key={columnIndex}>
                        <Skeleton width='75%' height={16} animation='wave' />
                      </TableCell>
                    ))}
                  </TableRow>
                </TableHead>
                <TableBody>
                  {Array.from({ length: 10 }, (_, rowIndex) => (
                    <TableRow key={rowIndex}>
                      {Array.from({ length: 4 }, (_, columnIndex) => (
                        <TableCell key={columnIndex}>
                          <Skeleton
                            variant={columnIndex === 3 ? 'rounded' : 'text'}
                            width={columnIndex === 3 ? 70 : '90%'}
                            height={20}
                            animation='wave'
                          />
                        </TableCell>
                      ))}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <div className='flex flex-col gap-3 px-3 py-4 md:hidden'>
              {Array.from({ length: 10 }, (_, rowIndex) => (
                <div key={rowIndex} className='rounded-xl border border-divider/80 p-3'>
                  {Array.from({ length: 4 }, (_, columnIndex) => (
                    <div key={columnIndex} className='flex items-center justify-between py-1.5'>
                      <Skeleton width='35%' height={18} animation='wave' />
                      <Skeleton width='45%' height={20} animation='wave' />
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </Card>
        ))}
      </div>
    </div>
  )
}

export default CrmWorkspaceSkeleton
