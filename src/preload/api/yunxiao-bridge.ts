import { ipcRenderer } from 'electron'
import type { PreloadApi } from '../api-types'

export const yunxiaoApi: PreloadApi['yunxiao'] = {
  connect: (args) => ipcRenderer.invoke('yunxiao:connect', args),
  disconnect: (args) => ipcRenderer.invoke('yunxiao:disconnect', args),
  selectAccount: (args) => ipcRenderer.invoke('yunxiao:selectAccount', args),
  status: () => ipcRenderer.invoke('yunxiao:status'),
  testConnection: (args) => ipcRenderer.invoke('yunxiao:testConnection', args),
  searchWorkItems: (args) => ipcRenderer.invoke('yunxiao:searchWorkItems', args),
  listWorkItems: (args) => ipcRenderer.invoke('yunxiao:listWorkItems', args),
  getWorkItem: (args) => ipcRenderer.invoke('yunxiao:getWorkItem', args),
  getWorkItemFile: (args) => ipcRenderer.invoke('yunxiao:getWorkItemFile', args),
  createWorkItem: (args) => ipcRenderer.invoke('yunxiao:createWorkItem', args),
  updateWorkItem: (args) => ipcRenderer.invoke('yunxiao:updateWorkItem', args),
  addWorkItemComment: (args) => ipcRenderer.invoke('yunxiao:addWorkItemComment', args),
  workItemComments: (args) => ipcRenderer.invoke('yunxiao:workItemComments', args),
  listProjects: (args) => ipcRenderer.invoke('yunxiao:listProjects', args),
  listWorkItemTypes: (args) => ipcRenderer.invoke('yunxiao:listWorkItemTypes', args)
}
