import { useCollapsedKeys } from "@/shared/lib/collapsed"

const COLLAPSED_PROJECTS_STORAGE_KEY = "agent-remote:collapsed-projects"

/** Which project groups are collapsed, remembered per viewer when local storage is available. */
export const useCollapsedProjects = () => useCollapsedKeys(COLLAPSED_PROJECTS_STORAGE_KEY)
