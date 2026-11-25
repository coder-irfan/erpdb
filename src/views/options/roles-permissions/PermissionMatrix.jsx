import { useState } from 'react'

import Accordion from '@mui/material/Accordion'
import AccordionDetails from '@mui/material/AccordionDetails'
import AccordionSummary from '@mui/material/AccordionSummary'
import Checkbox from '@mui/material/Checkbox'
import FormControlLabel from '@mui/material/FormControlLabel'
import Typography from '@mui/material/Typography'
import { useTheme } from '@mui/material/styles'

const MODULE_ICONS = {
  'Support & Help': 'tabler-lifebuoy'
}

const PermissionMatrix = ({ groups, selectedPermissionIds, onChange, translations, disabled = false }) => {
  const theme = useTheme()
  const [expandedModules, setExpandedModules] = useState(() => new Set(groups.slice(0, 1).map(group => group.module)))
  const selectedIds = new Set(selectedPermissionIds)

  const getPermissionLabel = permission => {
    const action = permission.key.split(':')[1]

    return (
      translations.permissionLabels?.[permission.key] ||
      permission.description ||
      translations.permissionActions?.[action] ||
      translations.permissionFallback
    )
  }

  const togglePermission = permissionId => {
    const nextIds = new Set(selectedIds)

    if (nextIds.has(permissionId)) nextIds.delete(permissionId)
    else nextIds.add(permissionId)

    onChange([...nextIds])
  }

  const toggleModule = permissions => {
    const nextIds = new Set(selectedIds)
    const allSelected = permissions.every(permission => nextIds.has(permission.id))

    permissions.forEach(permission => {
      if (allSelected) nextIds.delete(permission.id)
      else nextIds.add(permission.id)
    })

    onChange([...nextIds])
  }

  if (groups.length === 0) {
    return <Typography color='text.secondary'>{translations.noPermissions}</Typography>
  }

  return (
    <div data-tour='permission-matrix' className='flex flex-col gap-3'>
      {groups.map(group => {
        const selectedCount = group.permissions.filter(permission => selectedIds.has(permission.id)).length
        const allSelected = selectedCount === group.permissions.length && group.permissions.length > 0
        const expanded = expandedModules.has(group.module)
        const collapsedIcon = theme.direction === 'rtl' ? 'tabler-chevron-left' : 'tabler-chevron-right'

        return (
          <Accordion
            key={group.module}
            expanded={expanded}
            onChange={(_, nextExpanded) =>
              setExpandedModules(current => {
                const next = new Set(current)

                if (nextExpanded) next.add(group.module)
                else next.delete(group.module)

                return next
              })
            }
            disableGutters
            elevation={0}
            className='overflow-hidden rounded-lg border border-divider before:hidden'
          >
            <AccordionSummary
              expandIcon={<i className={expanded ? 'tabler-chevron-down' : collapsedIcon} />}
              className='bg-actionHover px-4'
              sx={{ '& .MuiAccordionSummary-expandIconWrapper.Mui-expanded': { transform: 'none' } }}
            >
              <div className='flex w-full flex-wrap items-center justify-between gap-3 pe-2'>
                <div className='flex items-center gap-3'>
                  <span className='flex size-9 items-center justify-center rounded bg-primaryLighter text-primary'>
                    <i className={MODULE_ICONS[group.module] || 'tabler-shield-check'} />
                  </span>
                  <div>
                    <Typography variant='h6'>
                      {translations.permissionModules?.[group.module] ||
                        group.module ||
                        translations.permissionModules?.Other}
                    </Typography>
                    <Typography variant='caption' color='text.secondary'>
                      {`${selectedCount}/${group.permissions.length} ${translations.permissionsLabel}`}
                    </Typography>
                  </div>
                </div>
                <FormControlLabel
                  className='m-0'
                  onClick={event => event.stopPropagation()}
                  onFocus={event => event.stopPropagation()}
                  control={
                    <Checkbox
                      size='small'
                      checked={allSelected}
                      indeterminate={selectedCount > 0 && !allSelected}
                      disabled={disabled}
                      onChange={() => toggleModule(group.permissions)}
                    />
                  }
                  label={<Typography variant='caption'>{translations.selectModule}</Typography>}
                />
              </div>
            </AccordionSummary>
            <AccordionDetails className='flex flex-col gap-5 p-4 sm:p-5'>
              {(group.sections || [{ name: group.module, permissions: group.permissions }]).map(section => (
                <section key={section.name}>
                  <div className='mb-2 flex items-center justify-between gap-3 border-be border-divider pb-2'>
                    <Typography variant='subtitle2' className='font-semibold'>
                      {translations.permissionSections?.[section.name] || section.name}
                    </Typography>
                    <Typography variant='caption' color='text.secondary'>
                      {section.permissions.filter(permission => selectedIds.has(permission.id)).length}/
                      {section.permissions.length}
                    </Typography>
                  </div>
                  <div className='grid grid-cols-1 gap-1 lg:grid-cols-2'>
                    {section.permissions.map(permission => (
                      <FormControlLabel
                        key={permission.id}
                        className='m-0 items-start rounded px-2 py-1 transition-colors hover:bg-actionHover'
                        control={
                          <Checkbox
                            size='small'
                            checked={selectedIds.has(permission.id)}
                            disabled={disabled}
                            onChange={() => togglePermission(permission.id)}
                          />
                        }
                        label={
                          <Typography component='span' variant='body2' color='text.primary' className='block py-1'>
                            {getPermissionLabel(permission)}
                          </Typography>
                        }
                      />
                    ))}
                  </div>
                </section>
              ))}
            </AccordionDetails>
          </Accordion>
        )
      })}
    </div>
  )
}

export default PermissionMatrix
