import type { User } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { db } from '../firebase';
import { VICKYTEX_DEFECTS, type PresetDefectItem } from '../data/vickytexDefects';
import type {
  DefectLog,
  DefectType,
  Disposition,
  LogStatus,
  Product,
  Severity,
  Supplier,
} from '../types/quality';
import { handleFirestoreError, OperationType } from './firestoreError';

const PUBLIC_EMAIL_DOMAINS = new Set([
  'gmail.com',
  'googlemail.com',
  'outlook.com',
  'hotmail.com',
  'live.com',
  'msn.com',
  'yahoo.com',
  'yahoo.com.br',
  'icloud.com',
  'me.com',
  'proton.me',
  'protonmail.com',
  'uol.com.br',
  'bol.com.br',
  'terra.com.br',
]);

function clampText(value: string, maxLength: number): string {
  return value.trim().slice(0, maxLength);
}

export function getAccessScope(user: User): { ownerId: string; orgDomain: string } {
  const email = user.email?.toLowerCase().trim() ?? '';
  const parts = email.split('@');
  const domain = parts.length === 2 ? parts[1] : '';
  const orgDomain =
    user.emailVerified && domain && !PUBLIC_EMAIL_DOMAINS.has(domain) ? clampText(domain, 100) : '';
  return {
    ownerId: user.uid,
    orgDomain,
  };
}

function buildScopedQuery(collectionName: string, user: User) {
  const scope = getAccessScope(user);
  const colRef = collection(db, collectionName);
  if (scope.orgDomain) {
    return query(colRef, where('orgDomain', '==', scope.orgDomain));
  }
  return query(colRef, where('ownerId', '==', scope.ownerId));
}

export async function upsertUserProfile(user: User): Promise<void> {
  const path = `users/${user.uid}/private/profile`;
  const ref = doc(db, 'users', user.uid, 'private', 'profile');
  try {
    const existingSnap = await getDoc(ref);
    const displayName = clampText(user.displayName || user.email?.split('@')[0] || 'Inspetor', 80);
    const email = clampText(user.email || 'sem-email@local', 120);
    if (!existingSnap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        displayName,
        email,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        displayName,
        email,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeDefectTypes(
  user: User,
  onData: (items: DefectType[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'defectTypes';
  const q = buildScopedQuery(path, user);
  return onSnapshot(
    q,
    (snap) => {
      const items: DefectType[] = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<DefectType, 'id'>),
      }));
      items.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
      onData(items);
    },
    (error) => {
      if (onError) {
        onError(error);
      }
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeSuppliers(
  user: User,
  onData: (items: Supplier[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'suppliers';
  const q = buildScopedQuery(path, user);
  return onSnapshot(
    q,
    (snap) => {
      const items: Supplier[] = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Supplier, 'id'>),
      }));
      items.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
      onData(items);
    },
    (error) => {
      if (onError) {
        onError(error);
      }
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeProducts(
  user: User,
  onData: (items: Product[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'products';
  const q = buildScopedQuery(path, user);
  return onSnapshot(
    q,
    (snap) => {
      const items: Product[] = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Product, 'id'>),
      }));
      items.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
      onData(items);
    },
    (error) => {
      if (onError) {
        onError(error);
      }
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeDefectLogs(
  user: User,
  onData: (items: DefectLog[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'defectLogs';
  const q = buildScopedQuery(path, user);
  return onSnapshot(
    q,
    (snap) => {
      const items: DefectLog[] = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<DefectLog, 'id'>),
      }));
      items.sort((a, b) => {
        if (a.dateStr !== b.dateStr) {
          return b.dateStr.localeCompare(a.dateStr);
        }
        const aSec = a.createdAt?.seconds ?? 0;
        const bSec = b.createdAt?.seconds ?? 0;
        return bSec - aSec;
      });
      onData(items);
    },
    (error) => {
      if (onError) {
        onError(error);
      }
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

// --- Defect Types CRUD ---
export async function createDefectType(
  user: User,
  input: { name: string; category: string; severity: Severity; description: string }
): Promise<string> {
  const path = 'defectTypes';
  const scope = getAccessScope(user);
  try {
    const docRef = await addDoc(collection(db, path), {
      ownerId: scope.ownerId,
      orgDomain: scope.orgDomain,
      name: clampText(input.name, 80),
      category: clampText(input.category || 'Geral', 40),
      severity: input.severity,
      description: clampText(input.description || '', 200),
      active: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateDefectType(
  id: string,
  input: { name: string; category: string; severity: Severity; description: string; active: boolean }
): Promise<void> {
  const path = `defectTypes/${id}`;
  try {
    await updateDoc(doc(db, 'defectTypes', id), {
      name: clampText(input.name, 80),
      category: clampText(input.category || 'Geral', 40),
      severity: input.severity,
      description: clampText(input.description || '', 200),
      active: input.active,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteDefectType(id: string): Promise<void> {
  const path = `defectTypes/${id}`;
  try {
    await deleteDoc(doc(db, 'defectTypes', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Suppliers CRUD ---
export async function createSupplier(
  user: User,
  input: { name: string; code: string; segment: string }
): Promise<string> {
  const path = 'suppliers';
  const scope = getAccessScope(user);
  try {
    const docRef = await addDoc(collection(db, path), {
      ownerId: scope.ownerId,
      orgDomain: scope.orgDomain,
      name: clampText(input.name, 100),
      code: clampText(input.code || '', 30),
      segment: clampText(input.segment || '', 60),
      active: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateSupplier(
  id: string,
  input: { name: string; code: string; segment: string; active: boolean }
): Promise<void> {
  const path = `suppliers/${id}`;
  try {
    await updateDoc(doc(db, 'suppliers', id), {
      name: clampText(input.name, 100),
      code: clampText(input.code || '', 30),
      segment: clampText(input.segment || '', 60),
      active: input.active,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteSupplier(id: string): Promise<void> {
  const path = `suppliers/${id}`;
  try {
    await deleteDoc(doc(db, 'suppliers', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Products CRUD ---
export async function createProduct(
  user: User,
  input: { name: string; sku: string; line: string }
): Promise<string> {
  const path = 'products';
  const scope = getAccessScope(user);
  try {
    const docRef = await addDoc(collection(db, path), {
      ownerId: scope.ownerId,
      orgDomain: scope.orgDomain,
      name: clampText(input.name, 100),
      sku: clampText(input.sku || '', 40),
      line: clampText(input.line || '', 60),
      active: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateProduct(
  id: string,
  input: { name: string; sku: string; line: string; active: boolean }
): Promise<void> {
  const path = `products/${id}`;
  try {
    await updateDoc(doc(db, 'products', id), {
      name: clampText(input.name, 100),
      sku: clampText(input.sku || '', 40),
      line: clampText(input.line || '', 60),
      active: input.active,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteProduct(id: string): Promise<void> {
  const path = `products/${id}`;
  try {
    await deleteDoc(doc(db, 'products', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Defect Logs CRUD ---
export interface InspectionBatchItemInput {
  defectType: DefectType;
  quantity: number;
  size: string;
  disposition: Disposition;
}

export async function createInspectionBatch(
  user: User,
  input: {
    dateStr: string;
    opCode: string;
    color: string;
    inspectedQty: number;
    product: Product;
    supplier: Supplier;
    notes: string;
    items: InspectionBatchItemInput[];
  }
): Promise<number> {
  if (input.items.length === 0) return 0;

  const path = 'defectLogs';
  const scope = getAccessScope(user);
  const inspectorName = clampText(
    user.displayName || user.email?.split('@')[0] || 'Inspetor',
    80
  );
  const inspected = Math.max(0, Math.min(1000000, Math.round(input.inspectedQty || 0)));
  const inspectionGroupId = `grp_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

  try {
    const CHUNK_SIZE = 400;
    for (let i = 0; i < input.items.length; i += CHUNK_SIZE) {
      const chunk = input.items.slice(i, i + CHUNK_SIZE);
      const batch = writeBatch(db);
      chunk.forEach((item, localIdx) => {
        const globalIdx = i + localIdx;
        const ref = doc(collection(db, path));
        batch.set(ref, {
          ownerId: scope.ownerId,
          orgDomain: scope.orgDomain,
          inspectorName,
          dateStr: input.dateStr,
          productId: input.product.id,
          productName: clampText(input.product.name, 100),
          supplierId: input.supplier.id,
          supplierName: clampText(input.supplier.name, 100),
          defectTypeId: item.defectType.id,
          defectName: clampText(item.defectType.name, 80),
          defectCategory: clampText(item.defectType.category, 40),
          severity: item.defectType.severity,
          quantity: Math.max(1, Math.min(100000, Math.round(item.quantity))),
          inspectedQty: globalIdx === 0 ? inspected : 0,
          batchCode: clampText(input.opCode || '', 40),
          color: clampText(input.color || '', 60),
          size: clampText(item.size || '', 20),
          disposition: item.disposition || 'nao_informada',
          inspectionGroupId,
          notes: clampText(input.notes || '', 300),
          status: 'aberto' as LogStatus,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });
      await batch.commit();
    }
    return input.items.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function createDefectLog(
  user: User,
  input: {
    dateStr: string;
    product: Product;
    supplier: Supplier;
    defectType: DefectType;
    quantity: number;
    inspectedQty: number;
    batchCode: string;
    color?: string;
    size?: string;
    disposition?: Disposition;
    notes: string;
  }
): Promise<string> {
  const path = 'defectLogs';
  const scope = getAccessScope(user);
  const qty = Math.max(1, Math.min(100000, Math.round(input.quantity)));
  const inspected = Math.max(0, Math.min(1000000, Math.round(input.inspectedQty || 0)));
  const inspectorName = clampText(
    user.displayName || user.email?.split('@')[0] || 'Inspetor',
    80
  );

  try {
    const docRef = await addDoc(collection(db, path), {
      ownerId: scope.ownerId,
      orgDomain: scope.orgDomain,
      inspectorName,
      dateStr: input.dateStr,
      productId: input.product.id,
      productName: clampText(input.product.name, 100),
      supplierId: input.supplier.id,
      supplierName: clampText(input.supplier.name, 100),
      defectTypeId: input.defectType.id,
      defectName: clampText(input.defectType.name, 80),
      defectCategory: clampText(input.defectType.category, 40),
      severity: input.defectType.severity,
      quantity: qty,
      inspectedQty: inspected,
      batchCode: clampText(input.batchCode || '', 40),
      color: clampText(input.color || '', 60),
      size: clampText(input.size || '', 20),
      disposition: input.disposition || 'nao_informada',
      inspectionGroupId: '',
      notes: clampText(input.notes || '', 300),
      status: 'aberto' as LogStatus,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateDefectLog(
  id: string,
  input: {
    status: LogStatus;
    notes: string;
    quantity: number;
    inspectedQty: number;
    batchCode: string;
    color?: string;
    size?: string;
    disposition?: Disposition;
  }
): Promise<void> {
  const path = `defectLogs/${id}`;
  try {
    await updateDoc(doc(db, 'defectLogs', id), {
      status: input.status,
      notes: clampText(input.notes || '', 300),
      quantity: Math.max(1, Math.min(100000, Math.round(input.quantity))),
      inspectedQty: Math.max(0, Math.min(1000000, Math.round(input.inspectedQty || 0))),
      batchCode: clampText(input.batchCode || '', 40),
      color: clampText(input.color || '', 60),
      size: clampText(input.size || '', 20),
      disposition: input.disposition || 'nao_informada',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteDefectLog(id: string): Promise<void> {
  const path = `defectLogs/${id}`;
  try {
    await deleteDoc(doc(db, 'defectLogs', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function bulkCreateDefectTypes(
  user: User,
  items: PresetDefectItem[],
  existingDefects: DefectType[]
): Promise<number> {
  const scope = getAccessScope(user);
  const existingNames = new Set(existingDefects.map((d) => d.name.trim().toUpperCase()));
  const toInsert = items.filter((item) => {
    const key = clampText(item.name, 80).toUpperCase();
    if (!key || existingNames.has(key)) return false;
    existingNames.add(key);
    return true;
  });

  if (toInsert.length === 0) return 0;

  const CHUNK_SIZE = 400;
  try {
    for (let i = 0; i < toInsert.length; i += CHUNK_SIZE) {
      const chunk = toInsert.slice(i, i + CHUNK_SIZE);
      const batch = writeBatch(db);
      for (const item of chunk) {
        const ref = doc(collection(db, 'defectTypes'));
        batch.set(ref, {
          ownerId: scope.ownerId,
          orgDomain: scope.orgDomain,
          name: clampText(item.name, 80),
          category: clampText(item.category || 'Geral', 40),
          severity: item.severity,
          description: clampText(item.description || '', 200),
          active: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }
    return toInsert.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'defectTypes-bulk-import');
  }
}

export async function syncVickytexDefects(
  user: User,
  existingDefects: DefectType[]
): Promise<number> {
  return bulkCreateDefectTypes(user, VICKYTEX_DEFECTS, existingDefects);
}

export async function seedStarterCatalogs(
  user: User,
  existing: { defects: DefectType[]; suppliers: number; products: number }
): Promise<void> {
  const scope = getAccessScope(user);

  await bulkCreateDefectTypes(user, VICKYTEX_DEFECTS, existing.defects);

  if (existing.suppliers === 0 || existing.products === 0) {
    const batch = writeBatch(db);

    if (existing.suppliers === 0) {
      const starterSuppliers = [
        { name: 'Fiação Sul Têxtil', code: 'FOR-001', segment: 'Fiação' },
        { name: 'Malharia Central', code: 'FOR-002', segment: 'Malharia' },
        { name: 'Tinturaria Vale Verde', code: 'FOR-003', segment: 'Beneficiamento' },
        { name: 'Aviamentos Horizonte', code: 'FOR-004', segment: 'Aviamentos' },
      ];
      for (const item of starterSuppliers) {
        const ref = doc(collection(db, 'suppliers'));
        batch.set(ref, {
          ownerId: scope.ownerId,
          orgDomain: scope.orgDomain,
          ...item,
          active: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }

    if (existing.products === 0) {
      const starterProducts = [
        { name: 'Malha Algodão Penteado 30.1', sku: 'PRD-101', line: 'Malhas Básicas' },
        { name: 'Moletom Felpado 3 Cabos', sku: 'PRD-204', line: 'Inverno' },
        { name: 'Ribana Canelada 2x1', sku: 'PRD-308', line: 'Acabamentos' },
        { name: 'Piquet Elastano Premium', sku: 'PRD-412', line: 'Linha Polo' },
      ];
      for (const item of starterProducts) {
        const ref = doc(collection(db, 'products'));
        batch.set(ref, {
          ownerId: scope.ownerId,
          orgDomain: scope.orgDomain,
          ...item,
          active: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }

    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'batch-starter-catalogs');
    }
  }
}
