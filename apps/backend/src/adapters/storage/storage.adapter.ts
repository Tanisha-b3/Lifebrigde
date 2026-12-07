import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";

export interface StoredObjectMeta {
  storageKey: string;
  sha256: string;
  sizeBytes: number;
  mimeType: string;
  driver: "local" | "gcs";
}

export interface StorageAdapter {
  putObject(args: {
    incidentId: string;
    fileName: string;
    mimeType: string;
    data: Buffer;
  }): Promise<StoredObjectMeta>;
  getObject(storageKey: string): Promise<Buffer>;
  deleteObject(storageKey: string): Promise<void>;
}

/**
 * Local development private storage adapter.
 * Stores uploaded evidence files outside the relational database on local disk.
 */
export class LocalDevStorageAdapter implements StorageAdapter {
  constructor(
    private readonly baseDir: string = process.env.VERCEL
      ? "/tmp/.lifebridge-storage"
      : path.resolve(process.cwd(), ".lifebridge-storage"),
  ) {}

  private resolveSafePath(storageKey: string): string {
    const normalized = path.normalize(storageKey).replace(/^(\.\.(\/|\\|$))+/, "");
    const full = path.resolve(this.baseDir, normalized);
    if (!full.startsWith(path.resolve(this.baseDir))) {
      throw new Error("Invalid storage key path traversal attempt");
    }
    return full;
  }

  async putObject(args: {
    incidentId: string;
    fileName: string;
    mimeType: string;
    data: Buffer;
  }): Promise<StoredObjectMeta> {
    const safeName = args.fileName.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 64);
    const storageKey = path.join(args.incidentId, `${randomUUID()}-${safeName}`);
    const target = this.resolveSafePath(storageKey);
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, args.data);
    const sha256 = createHash("sha256").update(args.data).digest("hex");
    return {
      storageKey,
      sha256,
      sizeBytes: args.data.length,
      mimeType: args.mimeType,
      driver: "local",
    };
  }

  async getObject(storageKey: string): Promise<Buffer> {
    return readFile(this.resolveSafePath(storageKey));
  }

  async deleteObject(storageKey: string): Promise<void> {
    await rm(this.resolveSafePath(storageKey), { force: true });
  }
}
