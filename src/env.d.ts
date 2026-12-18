/// <reference types="vite/client" />

/** Minimal File System Access API types (not in TS's DOM lib yet). */
interface FileSystemDirectoryHandle {
    readonly name: string;
    getFileHandle(name: string, options?: { create?: boolean }): Promise<FileSystemFileHandle>;
    getDirectoryHandle(name: string, options?: { create?: boolean }): Promise<FileSystemDirectoryHandle>;
}

interface FileSystemFileHandle {
    getFile(): Promise<File>;
    createWritable(): Promise<{ write(data: BlobPart | string): Promise<void>; close(): Promise<void> }>;
}

interface Window {
    showDirectoryPicker(options?: { id?: string; mode?: "read" | "readwrite" }): Promise<FileSystemDirectoryHandle>;
}
