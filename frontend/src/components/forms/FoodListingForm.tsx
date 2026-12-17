import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { Eye, ImagePlus, Save, Send } from 'lucide-react';
import type { FoodListing, FoodSafetyChecklistData } from '@/types/domain';
import { useAuth } from '@/contexts/AuthContext';
import { useFeatureFlags } from '@/hooks/useFeatureFlags';
import { dataService, type CreateListingInput } from '@/services/data/dataService';
import { getDefaultChecklist, SAFETY_CHECKLIST_ITEMS } from '@/utils/urgency';
import { FoodSafetyChecklist } from '@/components/food/FoodComponents';
import { LocationPicker } from '@/components/maps/LeafletComponents';

const listingSchema = z
  .object({
    title: z.string().min(3, 'Food title must be at least 3 characters'),
    description: z.string().min(10, 'Provide a clear description of the food'),
    category: z.enum(['cooked_meals', 'bakery', 'fruits_vegetables', 'packaged_food', 'dairy', 'other']),
    dietary_type: z.enum(['vegetarian', 'non_vegetarian', 'vegan', 'other']),
    quantity: z.coerce.number().positive('Quantity must be greater than zero'),
    unit: z.enum(['kg', 'portions', 'boxes', 'packets']),
    weight_kg: z.union([z.coerce.number().positive(), z.literal('')]).optional(),
    ingredients: z.string().optional(),
    allergens: z.string().min(1, 'Disclose allergens or enter "None known"'),
    prepared_at: z.string().min(1, 'Preparation time is required'),
    packaged_at: z.string().optional(),
    safe_consume_by: z.string().min(1, 'Safe-consume-by deadline is required'),
    storage_conditions: z.string().min(3, 'Storage conditions are required'),
    refrigeration_required: z.boolean(),
    packaging_condition: z.string().min(3, 'Packaging condition is required'),
    pickup_address: z.string().min(5, 'Pickup address is required'),
    city: z.string().min(2, 'City is required'),
    postal_code: z.string().optional(),
    latitude: z.coerce.number().min(-90).max(90),
    longitude: z.coerce.number().min(-180).max(180),
    pickup_start: z.string().min(1, 'Pickup start time is required'),
    pickup_end: z.string().min(1, 'Pickup end time is required'),
    contact_person: z.string().min(2, 'Contact person is required'),
    contact_number: z.string().min(7, 'Contact number is required'),
    pickup_instructions: z.string().optional(),
  })
  .superRefine((val, ctx) => {
    const now = Date.now();
    const preparedMs = new Date(val.prepared_at).getTime();
    const expiryMs = new Date(val.safe_consume_by).getTime();
    const startMs = new Date(val.pickup_start).getTime();
    const endMs = new Date(val.pickup_end).getTime();

    if (preparedMs > now + 60000) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['prepared_at'],
        message: 'Preparation time cannot be in the future.',
      });
    }
    if (expiryMs <= now) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['safe_consume_by'],
        message: 'Expired food cannot be published.',
      });
    }
    if (endMs <= startMs) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['pickup_end'],
        message: 'Pickup end time must be after pickup start time.',
      });
    }
    if (endMs > expiryMs) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['pickup_end'],
        message: 'Pickup window must complete before the safe-consume-by deadline.',
      });
    }
  });

type FormValues = z.infer<typeof listingSchema>;

function toLocalDatetimeInput(isoOrDate: Date | string): string {
  const d = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(
    d.getMinutes()
  )}`;
}

export function FoodListingForm({
  existingListing,
  onSuccess,
}: {
  existingListing?: FoodListing;
  onSuccess: (saved: FoodListing) => void;
}) {
  const { user, profile } = useAuth();
  const flags = useFeatureFlags();
  const [allocationMode, setAllocationMode] = useState<'whole' | 'split'>(
    existingListing?.allocation_mode || 'whole'
  );
  const [minClaimQty, setMinClaimQty] = useState<string>(
    existingListing?.minimum_claim_quantity ? String(existingListing.minimum_claim_quantity) : '10'
  );
  const [checklist, setChecklist] = useState<FoodSafetyChecklistData>(
    existingListing?.safety_check?.checklist_data || getDefaultChecklist(false)
  );
  const [imageUrl, setImageUrl] = useState<string>(existingListing?.image_url || '');
  const [uploadingImage, setUploadingImage] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [showPreview, setShowPreview] = useState(false);

  const now = new Date();
  const defaultPrepared = toLocalDatetimeInput(new Date(now.getTime() - 45 * 60000));
  const defaultPickupStart = toLocalDatetimeInput(now);
  const defaultPickupEnd = toLocalDatetimeInput(new Date(now.getTime() + 3 * 3600000));
  const defaultExpiry = toLocalDatetimeInput(new Date(now.getTime() + 4 * 3600000));

  const {
    register,
    watch,
    setValue,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(listingSchema),
    defaultValues: existingListing
      ? {
          title: existingListing.title,
          description: existingListing.description,
          category: existingListing.category,
          dietary_type: existingListing.dietary_type,
          quantity: existingListing.quantity,
          unit: existingListing.unit,
          weight_kg: existingListing.weight_kg ?? '',
          ingredients: existingListing.ingredients || '',
          allergens: existingListing.allergens || 'None known',
          prepared_at: toLocalDatetimeInput(existingListing.prepared_at),
          packaged_at: existingListing.packaged_at ? toLocalDatetimeInput(existingListing.packaged_at) : '',
          safe_consume_by: toLocalDatetimeInput(existingListing.safe_consume_by),
          storage_conditions: existingListing.storage_conditions,
          refrigeration_required: existingListing.refrigeration_required,
          packaging_condition: existingListing.packaging_condition,
          pickup_address: existingListing.pickup_address,
          city: existingListing.city,
          postal_code: existingListing.postal_code || '',
          latitude: existingListing.latitude,
          longitude: existingListing.longitude,
          pickup_start: toLocalDatetimeInput(existingListing.pickup_start),
          pickup_end: toLocalDatetimeInput(existingListing.pickup_end),
          contact_person: existingListing.contact_person,
          contact_number: existingListing.contact_number,
          pickup_instructions: existingListing.pickup_instructions || '',
        }
      : {
          category: 'cooked_meals',
          dietary_type: 'vegetarian',
          quantity: 50,
          unit: 'portions',
          weight_kg: 20,
          allergens: 'None known',
          prepared_at: defaultPrepared,
          safe_consume_by: defaultExpiry,
          storage_conditions: 'Kept warm in insulated food-grade containers',
          refrigeration_required: false,
          packaging_condition: 'Sealed food-grade trays',
          pickup_address: profile?.address || 'Plot 14, Gokhale Road, Dadar West',
          city: profile?.city || 'Mumbai',
          postal_code: profile?.postal_code || '400028',
          latitude: profile?.latitude ?? 19.0178,
          longitude: profile?.longitude ?? 72.8302,
          pickup_start: defaultPickupStart,
          pickup_end: defaultPickupEnd,
          contact_person: profile?.full_name || '',
          contact_number: profile?.phone || '',
        },
  });

  const lat = watch('latitude');
  const lng = watch('longitude');
  const currentValues = watch();

  const completedSafetyCount = SAFETY_CHECKLIST_ITEMS.filter((i) => checklist[i.key]).length;
  const progressPercent = Math.round(
    ((completedSafetyCount / SAFETY_CHECKLIST_ITEMS.length) * 50) +
      (currentValues.title ? 25 : 0) +
      (currentValues.pickup_address ? 25 : 0)
  );

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    setUploadingImage(true);
    try {
      const url = await dataService.uploadFoodImage(user.id, file);
      setImageUrl(url);
      toast.success('Food image uploaded.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Image upload failed');
    } finally {
      setUploadingImage(false);
    }
  };

  const submitWithStatus = (targetStatus: 'draft' | 'available') =>
    handleSubmit(async (values) => {
      if (!user) return;
      if (targetStatus === 'available' && completedSafetyCount < SAFETY_CHECKLIST_ITEMS.length) {
        toast.error('Please complete all 9 food handling declarations before publishing.');
        return;
      }

      setSubmitting(true);
      try {
        const payload: CreateListingInput = {
          title: values.title,
          description: values.description,
          category: values.category,
          dietary_type: values.dietary_type,
          quantity: values.quantity,
          unit: values.unit,
          weight_kg: values.weight_kg === '' || values.weight_kg == null ? null : Number(values.weight_kg),
          image_url: imageUrl || null,
          ingredients: values.ingredients,
          allergens: values.allergens,
          prepared_at: new Date(values.prepared_at).toISOString(),
          packaged_at: values.packaged_at ? new Date(values.packaged_at).toISOString() : null,
          safe_consume_by: new Date(values.safe_consume_by).toISOString(),
          storage_conditions: values.storage_conditions,
          refrigeration_required: values.refrigeration_required,
          packaging_condition: values.packaging_condition,
          pickup_address: values.pickup_address,
          city: values.city,
          postal_code: values.postal_code,
          latitude: values.latitude,
          longitude: values.longitude,
          pickup_start: new Date(values.pickup_start).toISOString(),
          pickup_end: new Date(values.pickup_end).toISOString(),
          contact_person: values.contact_person,
          contact_number: values.contact_number,
          pickup_instructions: values.pickup_instructions,
          ...(flags.smartSplitAllocation && !existingListing
            ? {
                allocation_mode: allocationMode,
                minimum_claim_quantity:
                  allocationMode === 'split' && Number(minClaimQty) > 0 ? Number(minClaimQty) : null,
              }
            : {}),
          status: targetStatus,
          checklist_data: checklist,
        };

        const saved = existingListing
          ? await dataService.updateListing(existingListing.id, user.id, payload)
          : await dataService.createListing(user.id, payload, Boolean(profile?.is_demo));

        toast.success(
          targetStatus === 'draft' ? 'Listing saved as draft.' : 'Surplus food listing published!'
        );
        onSuccess(saved);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : 'Could not save listing');
      } finally {
        setSubmitting(false);
      }
    });

  return (
    <div className="space-y-6">
      {/* Progress Indicator */}
      <div className="rounded-lg border border-[#DFE5DE] bg-white p-4">
        <div className="flex items-center justify-between text-xs font-medium text-[#202822]">
          <span>Listing Readiness</span>
          <span className="tabular-nums text-[#214E36]">{progressPercent}% complete</span>
        </div>
        <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#E8EEE5]">
          <div
            className="h-full rounded-full bg-[#214E36] transition-all"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </div>

      <form className="space-y-6" onSubmit={(e) => e.preventDefault()}>
        {/* Section 1: Basic Food Info */}
        <section className="space-y-4 rounded-lg border border-[#DFE5DE] bg-white p-6">
          <h2 className="border-b border-[#DFE5DE] pb-3 text-base font-semibold text-[#202822]">
            1. Basic Food Information
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#202822]">Food Title</label>
              <input
                {...register('title')}
                placeholder="e.g. 50 Vegetarian Dal Rice & Chapati Meal Boxes"
                className="input-field mt-1.5"
              />
              {errors.title && <p className="mt-1 text-xs text-[#B42318]">{errors.title.message}</p>}
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#202822]">Description</label>
              <textarea
                rows={3}
                {...register('description')}
                placeholder="Describe dish contents, meal state, and packaging."
                className="input-field mt-1.5"
              />
              {errors.description && (
                <p className="mt-1 text-xs text-[#B42318]">{errors.description.message}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-[#202822]">Food Category</label>
              <select {...register('category')} className="input-field mt-1.5">
                <option value="cooked_meals">Cooked meals</option>
                <option value="bakery">Bakery</option>
                <option value="fruits_vegetables">Fruits and vegetables</option>
                <option value="packaged_food">Packaged food</option>
                <option value="dairy">Dairy</option>
                <option value="other">Other</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#202822]">Dietary Type</label>
              <select {...register('dietary_type')} className="input-field mt-1.5">
                <option value="vegetarian">Vegetarian</option>
                <option value="vegan">Vegan</option>
                <option value="non_vegetarian">Non-vegetarian</option>
                <option value="other">Other or unspecified</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#202822]">Quantity</label>
              <input
                type="number"
                step="any"
                {...register('quantity')}
                className="input-field mt-1.5 tabular-nums"
              />
              {errors.quantity && <p className="mt-1 text-xs text-[#B42318]">{errors.quantity.message}</p>}
            </div>

            <div>
              <label className="block text-xs font-medium text-[#202822]">Quantity Unit</label>
              <select {...register('unit')} className="input-field mt-1.5">
                <option value="portions">Portions</option>
                <option value="kg">Kilograms</option>
                <option value="boxes">Boxes</option>
                <option value="packets">Packets</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#202822]">
                Approximate Weight in kg (Optional)
              </label>
              <input
                type="number"
                step="any"
                {...register('weight_kg')}
                placeholder="Leave blank if unknown"
                className="input-field mt-1.5 tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#202822]">
                Food Image (JPEG/PNG/WebP, max 5MB)
              </label>
              <label className="mt-1.5 flex cursor-pointer items-center justify-center gap-2 rounded-md border border-dashed border-[#DFE5DE] bg-[#F7F7F2] px-3 py-2 text-xs font-medium text-[#214E36] hover:bg-[#E8EEE5]/50">
                <ImagePlus className="h-4 w-4" />
                {uploadingImage ? 'Uploading...' : imageUrl ? 'Change Food Image' : 'Upload Photo'}
                <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={handleImageUpload} />
              </label>
              {imageUrl && (
                <img
                  src={imageUrl}
                  alt="Uploaded preview"
                  className="mt-2 h-24 w-40 rounded-lg border border-[#DFE5DE] object-cover"
                />
              )}
            </div>

            {flags.smartSplitAllocation && !existingListing && (
              <div className="sm:col-span-2 space-y-3 rounded-lg border border-[#DFE5DE] bg-[#F7F7F2] p-4">
                <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-[#202822]">
                  <input
                    type="checkbox"
                    checked={allocationMode === 'split'}
                    onChange={(e) => setAllocationMode(e.target.checked ? 'split' : 'whole')}
                    className="h-4 w-4 accent-[#214E36]"
                  />
                  Allow Smart Split Allocation across multiple compatible NGOs
                </label>
                {allocationMode === 'split' && (
                  <div className="max-w-xs">
                    <label className="block text-[11px] font-medium text-[#647067]">
                      Minimum Claim Quantity (same unit as donation)
                    </label>
                    <input
                      type="number"
                      min={1}
                      step="any"
                      value={minClaimQty}
                      onChange={(e) => setMinClaimQty(e.target.value)}
                      className="input-field mt-1 tabular-nums text-xs"
                    />
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-[#202822]">Known Allergens</label>
              <input
                {...register('allergens')}
                placeholder="e.g. Dairy, Gluten, Peanuts, or None known"
                className="input-field mt-1.5"
              />
              {errors.allergens && <p className="mt-1 text-xs text-[#B42318]">{errors.allergens.message}</p>}
            </div>
            <div>
              <label className="block text-xs font-medium text-[#202822]">
                Ingredients (Where available)
              </label>
              <input
                {...register('ingredients')}
                placeholder="e.g. Basmati rice, toor dal, cumin"
                className="input-field mt-1.5"
              />
            </div>
          </div>
        </section>

        {/* Section 2: Food Safety & Storage */}
        <section className="space-y-4 rounded-lg border border-[#DFE5DE] bg-white p-6">
          <h2 className="border-b border-[#DFE5DE] pb-3 text-base font-semibold text-[#202822]">
            2. Food Safety &amp; Shelf-Life Details
          </h2>
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-[#202822]">Preparation Time</label>
              <input
                type="datetime-local"
                {...register('prepared_at')}
                className="input-field mt-1.5 tabular-nums"
              />
              {errors.prepared_at && <p className="mt-1 text-xs text-[#B42318]">{errors.prepared_at.message}</p>}
            </div>

            <div>
              <label className="block text-xs font-medium text-[#202822]">Packaged Time (Optional)</label>
              <input
                type="datetime-local"
                {...register('packaged_at')}
                className="input-field mt-1.5 tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#202822]">Declared Safe-Consume-By</label>
              <input
                type="datetime-local"
                {...register('safe_consume_by')}
                className="input-field mt-1.5 tabular-nums"
              />
              {errors.safe_consume_by && (
                <p className="mt-1 text-xs text-[#B42318]">{errors.safe_consume_by.message}</p>
              )}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-[#202822]">Storage Conditions</label>
              <input
                {...register('storage_conditions')}
                className="input-field mt-1.5"
              />
              {errors.storage_conditions && (
                <p className="mt-1 text-xs text-[#B42318]">{errors.storage_conditions.message}</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-[#202822]">Packaging Condition</label>
              <input
                {...register('packaging_condition')}
                className="input-field mt-1.5"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs font-medium text-[#202822]">
            <input type="checkbox" {...register('refrigeration_required')} className="h-4 w-4 accent-[#214E36]" />
            Refrigeration required during transport and holding
          </label>

          <FoodSafetyChecklist value={checklist} onChange={setChecklist} />
        </section>

        {/* Section 3: Pickup Location & Window */}
        <section className="space-y-4 rounded-lg border border-[#DFE5DE] bg-white p-6">
          <h2 className="border-b border-[#DFE5DE] pb-3 text-base font-semibold text-[#202822]">
            3. Pickup Location &amp; Collection Window
          </h2>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#202822]">Pickup Address</label>
              <input
                {...register('pickup_address')}
                className="input-field mt-1.5"
              />
              {errors.pickup_address && (
                <p className="mt-1 text-xs text-[#B42318]">{errors.pickup_address.message}</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-[#202822]">City</label>
              <input
                {...register('city')}
                className="input-field mt-1.5"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-[#202822]">Latitude</label>
              <input
                type="number"
                step="any"
                {...register('latitude')}
                className="input-field mt-1.5 tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#202822]">Longitude</label>
              <input
                type="number"
                step="any"
                {...register('longitude')}
                className="input-field mt-1.5 tabular-nums"
              />
            </div>
          </div>

          <LocationPicker
            latitude={Number(lat) || 19.0178}
            longitude={Number(lng) || 72.8302}
            onChange={(newLat, newLng) => {
              setValue('latitude', newLat);
              setValue('longitude', newLng);
            }}
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-[#202822]">Pickup Window Start</label>
              <input
                type="datetime-local"
                {...register('pickup_start')}
                className="input-field mt-1.5 tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#202822]">Pickup Window End</label>
              <input
                type="datetime-local"
                {...register('pickup_end')}
                className="input-field mt-1.5 tabular-nums"
              />
              {errors.pickup_end && <p className="mt-1 text-xs text-[#B42318]">{errors.pickup_end.message}</p>}
            </div>

            <div>
              <label className="block text-xs font-medium text-[#202822]">Contact Person</label>
              <input
                {...register('contact_person')}
                className="input-field mt-1.5"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#202822]">Contact Number</label>
              <input
                {...register('contact_number')}
                className="input-field mt-1.5 tabular-nums"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#202822]">Special Pickup Instructions</label>
            <input
              {...register('pickup_instructions')}
              placeholder="e.g. Gate number, loading bay, bring insulated crates"
              className="input-field mt-1.5"
            />
          </div>
        </section>

        {/* Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#DFE5DE] bg-white p-4">
          <button
            type="button"
            onClick={() => setShowPreview((p) => !p)}
            className="btn-secondary text-xs"
          >
            <Eye className="h-3.5 w-3.5" />
            {showPreview ? 'Hide Preview' : 'Preview Listing'}
          </button>

          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              disabled={submitting}
              onClick={submitWithStatus('draft')}
              className="btn-secondary text-xs text-[#214E36]"
            >
              <Save className="h-3.5 w-3.5" />
              Save as Draft
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={submitWithStatus('available')}
              className="btn-primary text-xs"
            >
              <Send className="h-3.5 w-3.5" />
              {submitting ? 'Publishing...' : existingListing ? 'Update & Publish' : 'Publish Surplus Listing'}
            </button>
          </div>
        </div>
      </form>

      {showPreview && (
        <div className="rounded-lg border border-[#214E36]/30 bg-white p-6">
          <p className="text-xs font-medium uppercase tracking-wider text-[#214E36]">Listing Preview</p>
          <h3 className="mt-2 text-lg font-semibold text-[#202822]">
            {currentValues.title || 'Untitled Food Listing'}
          </h3>
          <p className="mt-1 text-sm text-[#647067]">{currentValues.description}</p>
          <div className="mt-3 flex flex-wrap gap-4 text-xs font-medium tabular-nums text-[#202822]">
            <span>
              Quantity: {currentValues.quantity} {currentValues.unit}
            </span>
            <span>Allergens: {currentValues.allergens}</span>
            <span>
              Safety Checklist: {completedSafetyCount}/{SAFETY_CHECKLIST_ITEMS.length}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

