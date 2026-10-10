declare module "scratchblocks" {
  const scratchblocks: {
    renderMatching(
      selector: string,
      options?: { style?: string; inline?: boolean; scale?: number },
    ): void;
  };
  export default scratchblocks;
}

interface ImportMetaEnv {
  /** Where the printable PDFs are served from (the bucket's public URL). */
  readonly PUBLIC_RESOURCE_BASE_URL?: string;
}
