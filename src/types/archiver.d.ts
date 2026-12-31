// archiver v8 ships ESM without types; minimal surface used by /api/backup.
declare module "archiver" {
  import type { Transform } from "node:stream";
  export class ZipArchive extends Transform {
    constructor(options?: { zlib?: { level?: number } });
    file(filepath: string, data: { name: string }): this;
    directory(dirpath: string, destpath: string | false): this;
    append(source: string | Buffer, data: { name: string }): this;
    finalize(): Promise<void>;
  }
}
