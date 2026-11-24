import type { TuiAgentConfig } from './agent-launch/catalog/tui-agent-config-types'

export function getTuiAgentDetectCommands(config: TuiAgentConfig): string[] {
  return [config.detectCmd, ...(config.detectCmdAliases ?? [])]
}
