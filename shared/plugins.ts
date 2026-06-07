export interface PluginManifest {
  id: string;
  name: string;
  version: string;
  author: string;
  description: string;
}

export const pluginIdMaxLength = 128;
export const pluginIdPattern = /^[a-z][a-z0-9_-]*$/;

export interface PluginListItem extends PluginManifest {
  active: boolean;
}

export interface PluginToggleRequest {
  active: boolean;
}

export interface PluginToggleResponse {
  id: string;
  active: boolean;
}

export interface PluginSuccessResponse<T> {
  status: "success";
  data: T;
}

export type PluginListResponse = PluginSuccessResponse<PluginListItem[]>;
export type PluginToggleApiResponse =
  PluginSuccessResponse<PluginToggleResponse>;

export interface ToggleAdminPluginPayload extends PluginToggleRequest {
  id: string;
}
