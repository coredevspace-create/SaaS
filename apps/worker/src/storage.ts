import { createReadStream, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { dirname, resolve } from 'node:path';
import { createClient } from '@supabase/supabase-js';

/**
 * Stockage des fichiers produits (narration, MP4, SRT, vignette).
 * Une référence est « bucket/chemin » : c'est ce que le web signe ensuite
 * (lib/storage.ts côté apps/web).
 */
export interface Storage {
  put(ref: string, data: Buffer, contentType: string): Promise<void>;
  get(ref: string): Promise<Buffer>;
  /** URL lisible par le navigateur du moteur de rendu, valable le temps du rendu. */
  readUrl(ref: string, contentType: string): Promise<string>;
}

const split = (ref: string) => {
  const [bucket, ...rest] = ref.split('/');
  if (!bucket || !rest.length) throw new Error(`référence de fichier invalide : ${ref}`);
  return { bucket, path: rest.join('/') };
};

export class SupabaseStorage implements Storage {
  private client;
  constructor(url: string, secretKey: string) {
    this.client = createClient(url, secretKey, { auth: { persistSession: false, autoRefreshToken: false } });
  }
  async put(ref: string, data: Buffer, contentType: string) {
    const { bucket, path } = split(ref);
    const { error } = await this.client.storage.from(bucket).upload(path, data, { contentType, upsert: true });
    if (error) throw new Error(`upload ${ref} : ${error.message}`);
  }
  async get(ref: string) {
    const { bucket, path } = split(ref);
    const { data, error } = await this.client.storage.from(bucket).download(path);
    if (error || !data) throw new Error(`lecture ${ref} : ${error?.message}`);
    return Buffer.from(await data.arrayBuffer());
  }
  async readUrl(ref: string) {
    const { bucket, path } = split(ref);
    const { data, error } = await this.client.storage.from(bucket).createSignedUrl(path, 3600);
    if (error || !data) throw new Error(`URL signée ${ref} : ${error?.message}`);
    return data.signedUrl;
  }
}

/** Dossier local : essais et tests, sans projet Supabase. */
export class LocalStorage implements Storage {
  private root: string;
  constructor(root: string) {
    this.root = root;
  }
  private file(ref: string) {
    const { bucket, path } = split(ref);
    const f = resolve(this.root, bucket, path);
    if (!f.startsWith(resolve(this.root))) throw new Error(`chemin hors du stockage : ${ref}`);
    return f;
  }
  async put(ref: string, data: Buffer) {
    const f = this.file(ref);
    mkdirSync(dirname(f), { recursive: true });
    writeFileSync(f, data);
  }
  async get(ref: string) {
    return readFileSync(this.file(ref));
  }
  /**
   * Le moteur de rendu lit les fichiers par HTTP (une data URL est refusée au
   * mixage audio de Remotion) : un petit serveur en boucle locale joue le rôle
   * de l'URL signée de Supabase Storage. Il ne sert que ce dossier.
   */
  private server: Promise<{ srv: Server; port: number }> | null = null;
  async readUrl(ref: string, contentType: string) {
    this.file(ref); // valide la référence
    this.server ??= new Promise((ok) => {
      const srv = createServer((req, res) => {
        const f = this.file(decodeURIComponent((req.url ?? '/').slice(1)));
        if (!existsSync(f)) {
          res.writeHead(404).end();
          return;
        }
        res.writeHead(200, { 'content-type': contentType, 'access-control-allow-origin': '*' });
        createReadStream(f).pipe(res);
      });
      srv.listen(0, '127.0.0.1', () => ok({ srv, port: (srv.address() as { port: number }).port }));
      srv.unref();
    });
    const { port } = await this.server;
    return `http://127.0.0.1:${port}/${ref.split('/').map(encodeURIComponent).join('/')}`;
  }
}

export function storageFromEnv(): Storage {
  const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (url && key) return new SupabaseStorage(url, key);
  const dir = process.env.STORYBLOC_LOCAL_STORAGE;
  if (dir) return new LocalStorage(dir);
  throw new Error('aucun stockage : SUPABASE_URL + SUPABASE_SECRET_KEY, ou STORYBLOC_LOCAL_STORAGE');
}

