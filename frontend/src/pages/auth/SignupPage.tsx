import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { AnnaSetuLogo } from '@/components/common/AnnaSetuLogo';
import type { DietaryType, FoodCategory } from '@/types/domain';
import { CATEGORY_LABELS, DIETARY_LABELS } from '@/utils/urgency';

const signupSchema = z
  .object({
    role: z.enum(['donor', 'collector']),
    full_name: z.string().min(2, 'Full name is required'),
    organisation_name: z.string().min(2, 'Organisation or business name is required'),
    organisation_type: z.string().min(2, 'Select an organisation type'),
    email: z.string().email('Valid email required'),
    phone: z.string().min(7, 'Phone number is required'),
    address: z.string().min(5, 'Address is required'),
    city: z.string().min(2, 'City is required'),
    postal_code: z.string().optional(),
    latitude: z.coerce.number().optional(),
    longitude: z.coerce.number().optional(),
    password: z.string().min(6, 'Password must be at least 6 characters'),
    confirm_password: z.string().min(6, 'Confirm your password'),
    registration_details: z.string().optional(),
    daily_food_requirement: z.coerce.number().min(0).optional(),
    maximum_collection_capacity: z.coerce.number().min(1).optional(),
    refrigeration_available: z.boolean().optional(),
    storage_capabilities: z.string().optional(),
    operating_hours: z.string().optional(),
  })
  .refine((v) => v.password === v.confirm_password, {
    message: 'Passwords do not match',
    path: ['confirm_password'],
  });

type SignupValues = z.infer<typeof signupSchema>;

export function SignupPage() {
  const [searchParams] = useSearchParams();
  const initialRole = searchParams.get('role') === 'collector' ? 'collector' : 'donor';
  const { register: registerUser } = useAuth();
  const navigate = useNavigate();

  const [acceptedCategories, setAcceptedCategories] = useState<FoodCategory[]>([
    'cooked_meals',
    'bakery',
    'fruits_vegetables',
  ]);
  const [acceptedDietary, setAcceptedDietary] = useState<DietaryType[]>(['vegetarian', 'vegan']);
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    watch,
    setValue,
    handleSubmit,
    formState: { errors },
  } = useForm<SignupValues>({
    resolver: zodResolver(signupSchema),
    defaultValues: {
      role: initialRole,
      organisation_type: initialRole === 'donor' ? 'Restaurant' : 'NGO',
      city: 'Mumbai',
      latitude: 19.076,
      longitude: 72.8777,
      daily_food_requirement: 50,
      maximum_collection_capacity: 100,
      refrigeration_available: false,
      storage_capabilities: 'Ambient dry racks',
      operating_hours: '08:00 - 21:00',
    },
  });

  const role = watch('role');

  const toggleCategory = (cat: FoodCategory) => {
    setAcceptedCategories((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    );
  };

  const toggleDietary = (diet: DietaryType) => {
    setAcceptedDietary((prev) =>
      prev.includes(diet) ? prev.filter((d) => d !== diet) : [...prev, diet]
    );
  };

  const onSubmit = async (values: SignupValues) => {
    setSubmitting(true);
    try {
      const profile = await registerUser({
        email: values.email,
        password: values.password,
        full_name: values.full_name,
        organisation_name: values.organisation_name,
        role: values.role,
        organisation_type: values.organisation_type,
        phone: values.phone,
        address: values.address,
        city: values.city,
        postal_code: values.postal_code,
        latitude: values.latitude,
        longitude: values.longitude,
        registration_details: values.registration_details,
        collectorPrefs:
          values.role === 'collector'
            ? {
                daily_food_requirement: values.daily_food_requirement ?? 50,
                maximum_collection_capacity: values.maximum_collection_capacity ?? 100,
                accepted_food_categories: acceptedCategories,
                accepted_dietary_types: acceptedDietary,
                refrigeration_available: Boolean(values.refrigeration_available),
                storage_capabilities: values.storage_capabilities || 'Ambient dry storage',
                operating_hours: values.operating_hours || '08:00 - 21:00',
              }
            : undefined,
      });

      toast.success(
        profile
          ? 'Registration complete! Verification status starts as unverified.'
          : 'Check your email to confirm your account before signing in.'
      );
      if (profile) {
        navigate(profile.role === 'collector' ? '/collector/dashboard' : '/donor/dashboard');
      } else {
        navigate('/login');
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Registration failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAFAF5] px-4 py-10">
      <div className="mx-auto max-w-2xl rounded-3xl border border-emerald-900/10 bg-white p-6 sm:p-8 shadow-elevated">
        <Link to="/">
          <AnnaSetuLogo />
        </Link>
        <h1 className="mt-5 text-2xl font-extrabold text-[#1F2937]">Create an AnnaSetu Account</h1>
        <p className="mt-1 text-sm text-[#64748B]">
          New organisations register as <strong>Unverified</strong> until reviewed.
        </p>

        <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-5">
          {/* Role Switch */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-[#64748B]">
              Select Your Role
            </label>
            <div className="mt-2 grid grid-cols-2 gap-3">
              {(['donor', 'collector'] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => {
                    setValue('role', r);
                    setValue('organisation_type', r === 'donor' ? 'Restaurant' : 'NGO');
                  }}
                  className={`rounded-2xl border p-3.5 text-left transition-all ${
                    role === r
                      ? 'border-[#166534] bg-[#DCFCE7]/60 ring-2 ring-[#166534]/20'
                      : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <p className="text-sm font-bold text-[#1F2937]">
                    {r === 'donor' ? 'Food Donor' : 'Collector / NGO'}
                  </p>
                  <p className="mt-0.5 text-xs text-[#64748B]">
                    {r === 'donor'
                      ? 'Restaurants, hotels, bakeries, caterers'
                      : 'NGOs, food banks, shelters, kitchens'}
                  </p>
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-bold">Full Name</label>
              <input
                {...register('full_name')}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
              {errors.full_name && <p className="mt-1 text-xs text-[#DC2626]">{errors.full_name.message}</p>}
            </div>

            <div>
              <label className="block text-xs font-bold">Organisation / Business Name</label>
              <input
                {...register('organisation_name')}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
              {errors.organisation_name && (
                <p className="mt-1 text-xs text-[#DC2626]">{errors.organisation_name.message}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-bold">Organisation Type</label>
              <select
                {...register('organisation_type')}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              >
                {role === 'donor' ? (
                  <>
                    <option value="Restaurant">Restaurant</option>
                    <option value="Hotel">Hotel</option>
                    <option value="Hostel">Hostel</option>
                    <option value="Caterer">Caterer</option>
                    <option value="Event Organiser">Event Organiser</option>
                    <option value="Bakery">Bakery</option>
                    <option value="Grocery Store">Grocery Store</option>
                  </>
                ) : (
                  <>
                    <option value="NGO">NGO</option>
                    <option value="Food Bank">Food Bank</option>
                    <option value="Shelter">Shelter</option>
                    <option value="Community Kitchen">Community Kitchen</option>
                    <option value="Charitable Organisation">Charitable Organisation</option>
                  </>
                )}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold">Phone Number</label>
              <input
                {...register('phone')}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                placeholder="+91-98200-00000"
              />
              {errors.phone && <p className="mt-1 text-xs text-[#DC2626]">{errors.phone.message}</p>}
            </div>

            <div>
              <label className="block text-xs font-bold">Email Address</label>
              <input
                type="email"
                {...register('email')}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
              {errors.email && <p className="mt-1 text-xs text-[#DC2626]">{errors.email.message}</p>}
            </div>

            <div>
              <label className="block text-xs font-bold">City</label>
              <input
                {...register('city')}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold">Street Address</label>
              <input
                {...register('address')}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
              {errors.address && <p className="mt-1 text-xs text-[#DC2626]">{errors.address.message}</p>}
            </div>
            <div>
              <label className="block text-xs font-bold">Postal Code</label>
              <input
                {...register('postal_code')}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-bold">Latitude (Optional)</label>
              <input
                type="number"
                step="any"
                {...register('latitude')}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold">Longitude (Optional)</label>
              <input
                type="number"
                step="any"
                {...register('longitude')}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
          </div>

          {role === 'collector' && (
            <div className="space-y-4 rounded-2xl border border-emerald-900/10 bg-[#FAFAF5] p-4">
              <h2 className="text-sm font-bold text-[#14532D]">
                Collector Capacity &amp; Handling Capabilities
              </h2>
              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-bold">Org Registration No.</label>
                  <input
                    {...register('registration_details')}
                    placeholder="Optional"
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold">Daily Food Need (kg)</label>
                  <input
                    type="number"
                    {...register('daily_food_requirement')}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold">Max Capacity (kg)</label>
                  <input
                    type="number"
                    {...register('maximum_collection_capacity')}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <p className="text-xs font-bold">Accepted Food Categories</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {(Object.keys(CATEGORY_LABELS) as FoodCategory[]).map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => toggleCategory(cat)}
                      className={`rounded-full border px-3 py-1 text-xs font-semibold ${
                        acceptedCategories.includes(cat)
                          ? 'border-[#166534] bg-[#166534] text-white'
                          : 'border-slate-200 bg-white text-[#64748B]'
                      }`}
                    >
                      {CATEGORY_LABELS[cat]}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="text-xs font-bold">Dietary Preferences Accepted</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {(Object.keys(DIETARY_LABELS) as DietaryType[]).map((diet) => (
                    <button
                      key={diet}
                      type="button"
                      onClick={() => toggleDietary(diet)}
                      className={`rounded-full border px-3 py-1 text-xs font-semibold ${
                        acceptedDietary.includes(diet)
                          ? 'border-[#166534] bg-[#166534] text-white'
                          : 'border-slate-200 bg-white text-[#64748B]'
                      }`}
                    >
                      {DIETARY_LABELS[diet]}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-bold">Storage Capabilities</label>
                  <input
                    {...register('storage_capabilities')}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold">Operating Hours</label>
                  <input
                    {...register('operating_hours')}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs font-semibold text-[#1F2937]">
                <input type="checkbox" {...register('refrigeration_available')} className="h-4 w-4 accent-[#166534]" />
                Refrigeration / Cold-chain storage available
              </label>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-bold">Password</label>
              <input
                type="password"
                {...register('password')}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
              {errors.password && <p className="mt-1 text-xs text-[#DC2626]">{errors.password.message}</p>}
            </div>
            <div>
              <label className="block text-xs font-bold">Confirm Password</label>
              <input
                type="password"
                {...register('confirm_password')}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
              {errors.confirm_password && (
                <p className="mt-1 text-xs text-[#DC2626]">{errors.confirm_password.message}</p>
              )}
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-[#166534] py-3 text-sm font-bold text-white hover:bg-[#14532D] disabled:opacity-60"
          >
            {submitting ? 'Creating Account...' : 'Create Account'}
          </button>
        </form>

        <p className="mt-5 text-center text-xs text-[#64748B]">
          Already registered?{' '}
          <Link to="/login" className="font-bold text-[#166534] hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}

