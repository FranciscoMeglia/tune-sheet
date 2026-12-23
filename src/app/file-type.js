/** Whether a file name ends in one of the extensions. The inputs' `accept` is only a hint, and drops skip it. */
export const hasExtension = (name, extensions) => extensions.includes(name.match(/\.([^.]+)$/)?.[1].toLowerCase());
