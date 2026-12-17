import { supabase } from '@/lib/supabase';

export type ListingStatus = 'active' | 'inactive';

export type SellerListing = {
  id: string;
  title: string;
  description: string;
  priceMinor: number;
  costPriceMinor: number | null;
  stockQty: number;
  images: string[];
  status: ListingStatus;
  categoryId: string;
  categoryName: string;
  createdAt: string;
  publishedAt: string | null;
  variants: { sku?: string; name: string; options: string[] }[];
};

const LISTING_COLUMNS = [
  'id',
  'title',
  'description',
  'selling_price_minor',
  'stock_qty',
  'images',
  'status',
  'category_id',
  'created_at',
  'published_at',
  'variants',
  'categories(name)',
].join(',');

type ListingRow = {
  id: string;
  title: string;
  description: string | null;
  selling_price_minor: number;
  stock_qty: number;
  images: string[] | null;
  status: string;
  category_id: string;
  created_at: string;
  published_at: string | null;
  variants: unknown;
  categories: { name: string } | { name: string }[] | null;
};

function categoryName(row: ListingRow): string {
  const relation = row.categories;
  if (!relation) return 'Uncategorised';
  return (Array.isArray(relation) ? relation[0]?.name : relation.name) ?? 'Uncategorised';
}

function mapListing(row: ListingRow, costPriceMinor: number | null = null): SellerListing {
  return {
    id: row.id,
    title: row.title,
    description: row.description ?? '',
    priceMinor: row.selling_price_minor,
    costPriceMinor,
    stockQty: row.stock_qty,
    images: (row.images ?? []).filter(Boolean),
    status: row.status === 'active' ? 'active' : 'inactive',
    categoryId: row.category_id,
    categoryName: categoryName(row),
    createdAt: row.created_at,
    publishedAt: row.published_at,
    variants: Array.isArray(row.variants) ? (row.variants as { sku?: string; name: string; options: string[] }[]) : [],
  };
}

/** Every listing owned by the signed-in seller, newest first. */
export async function fetchMyListings(): Promise<SellerListing[]> {
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError) throw userError;
  const sellerId = userData.user?.id;
  if (!sellerId) throw new Error('Sign in to manage your listings.');

  const { data, error } = await supabase
    .from('products')
    .select(LISTING_COLUMNS)
    .eq('seller_id', sellerId)
    .order('created_at', { ascending: false });
  if (error) throw error;

  const listings = ((data ?? []) as unknown as ListingRow[]).map(mapListing);

  // Cost price lives in the owner-only product_costs table. Fetch it for
  // these listings so the dashboard can show profit per item.
  const productIds = listings.map((listing) => listing.id);
  if (productIds.length === 0) return listings;

  const { data: costRows } = await supabase
    .from('product_costs')
    .select('product_id,cost_price_minor')
    .in('product_id', productIds);

  const costByProduct = new Map(
    (costRows ?? []).map((row) => [row.product_id as string, row.cost_price_minor as number]),
  );

  return listings.map((listing) => ({
    ...listing,
    costPriceMinor: costByProduct.get(listing.id) ?? listing.costPriceMinor,
  }));
}

/** One listing, used to prefill the edit form. */
export async function fetchListing(id: string): Promise<SellerListing | null> {
  const { data, error } = await supabase
    .from('products')
    .select(LISTING_COLUMNS)
    .eq('id', id)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const listing = mapListing(data as unknown as ListingRow);

  const { data: costRow } = await supabase
    .from('product_costs')
    .select('cost_price_minor')
    .eq('product_id', id)
    .maybeSingle();
  if (costRow) {
    listing.costPriceMinor = costRow.cost_price_minor as number;
  }
  return listing;
}

/** Show or hide a listing from buyers. */
export async function setListingStatus(id: string, status: ListingStatus): Promise<void> {
  const { error } = await supabase.from('products').update({ status }).eq('id', id);
  if (error) throw error;
}

export async function deleteListing(id: string): Promise<void> {
  const { error } = await supabase.from('products').delete().eq('id', id);
  if (error) throw error;
}

/** Save (or update) the owner-only cost price for a listing. */
export async function setListingCostPrice(productId: string, costPriceMinor: number): Promise<void> {
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError) throw userError;
  const sellerId = userData.user?.id;
  if (!sellerId) throw new Error('Sign in to manage your listings.');

  // Upsert by product_id (one cost row per product).
  const { error } = await supabase
    .from('product_costs')
    .upsert(
      {
        product_id: productId,
        seller_id: sellerId,
        cost_price_minor: costPriceMinor,
        created_by: sellerId,
      },
      { onConflict: 'product_id' },
    );
  if (error) throw error;
}
