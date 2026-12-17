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
    <div className="min-h-screen bg-[#F7F7F2] px-4 py-10">
      <div className="mx-auto max-w-2xl rounded-lg border border-[#DFE5DE] bg-white p-6 sm:p-8">
        <Link to="/">
          <AnnaSetuLogo />
        </Link>
        <h1 className="mt-5 text-2xl font-semibold tracking-tight text-[#202822]">
          Create an AnnaSetu Account
        </h1>
        <p className="mt-1 text-sm text-[#647067]">
          New organisations register as <strong className="font-medium text-[#202822]">Unverified</strong> until reviewed.
        </p>

        <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-5">
          <div>
            <label className="block text-xs font-medium uppercase tracking-wider text-[#647067]">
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
                  className={`rounded-lg border p-3.5 text-left transition-colors ${
                    role === r
                      ? 'border-[#214E36] bg-[#E8EEE5]/60'
                      : 'border-[#DFE5DE] bg-white hover:bg-[#F7F7F2]'
                  }`}
                >
                  <p className="text-sm font-semibold text-[#202822]">
                    {r === 'donor' ? 'Food Donor' : 'Collector / NGO'}
                  </p>
                  <p className="mt-0.5 text-xs text-[#647067]">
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
              <label className="block text-xs font-medium text-[#202822]">Full Name</label>
              <input {...register('full_name')} className="input-field mt-1.5" />
              {errors.full_name && <p className="mt-1 text-xs text-[#B42318]">{errors.full_name.message}</p>}
            </div>

            <div>
              <label className="block text-xs font-medium text-[#202822]">
                Organisation / Business Name
              </label>
              <input {...register('organisation_name')} className="input-field mt-1.5" />
              {errors.organisation_name && (
                <p className="mt-1 text-xs text-[#B42318]">{errors.organisation_name.message}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-[#202822]">Organisation Type</label>
              <select {...register('organisation_type')} className="input-field mt-1.5">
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
              <label className="block text-xs font-medium text-[#202822]">Phone Number</label>
              <input
                {...register('phone')}
                className="input-field mt-1.5"
                placeholder="+91-98200-00000"
              />
              {errors.phone && <p className="mt-1 text-xs text-[#B42318]">{errors.phone.message}</p>}
            </div>

            <div>
              <label className="block text-xs font-medium text-[#202822]">Email Address</label>
              <input type="email" {...register('email')} className="input-field mt-1.5" />
              {errors.email && <p className="mt-1 text-xs text-[#B42318]">{errors.email.message}</p>}
            </div>

            <div>
              <label className="block text-xs font-medium text-[#202822]">City</label>
              <input {...register('city')} className="input-field mt-1.5" />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#202822]">Street Address</label>
              <input {...register('address')} className="input-field mt-1.5" />
              {errors.address && <p className="mt-1 text-xs text-[#B42318]">{errors.address.message}</p>}
            </div>
            <div>
              <label className="block text-xs font-medium text-[#202822]">Postal Code</label>
              <input {...register('postal_code')} className="input-field mt-1.5" />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-[#202822]">Latitude (Optional)</label>
              <input
                type="number"
                step="any"
                {...register('latitude')}
                className="input-field mt-1.5 tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#202822]">Longitude (Optional)</label>
              <input
                type="number"
                step="any"
                {...register('longitude')}
                className="input-field mt-1.5 tabular-nums"
              />
            </div>
          </div>

          {role === 'collector' && (
            <div className="space-y-4 rounded-lg border border-[#DFE5DE] bg-[#F7F7F2] p-4">
              <h2 className="text-sm font-semibold text-[#202822]">
                Collector Capacity &amp; Handling Capabilities
              </h2>
              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-medium text-[#202822]">Org Registration No.</label>
                  <input
                    {...register('registration_details')}
                    placeholder="Optional"
                    className="input-field mt-1.5"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#202822]">Daily Food Need (kg)</label>
                  <input
                    type="number"
                    {...register('daily_food_requirement')}
                    className="input-field mt-1.5 tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#202822]">Max Capacity (kg)</label>
                  <input
                    type="number"
                    {...register('maximum_collection_capacity')}
                    className="input-field mt-1.5 tabular-nums"
                  />
                </div>
              </div>

              <div>
                <p className="text-xs font-medium text-[#202822]">Accepted Food Categories</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {(Object.keys(CATEGORY_LABELS) as FoodCategory[]).map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => toggleCategory(cat)}
                      className={`rounded-md border px-3 py-1.5 text-xs font-medium transition-colors ${
                        acceptedCategories.includes(cat)
                          ? 'border-[#214E36] bg-[#214E36] text-white'
                          : 'border-[#DFE5DE] bg-white text-[#647067] hover:bg-white/80'
                      }`}
                    >
                      {CATEGORY_LABELS[cat]}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="text-xs font-medium text-[#202822]">Dietary Preferences Accepted</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {(Object.keys(DIETARY_LABELS) as DietaryType[]).map((diet) => (
                    <button
                      key={diet}
                      type="button"
                      onClick={() => toggleDietary(diet)}
                      className={`rounded-md border px-3 py-1.5 text-xs font-medium transition-colors ${
                        acceptedDietary.includes(diet)
                          ? 'border-[#214E36] bg-[#214E36] text-white'
                          : 'border-[#DFE5DE] bg-white text-[#647067] hover:bg-white/80'
                      }`}
                    >
                      {DIETARY_LABELS[diet]}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-[#202822]">Storage Capabilities</label>
                  <input {...register('storage_capabilities')} className="input-field mt-1.5" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#202822]">Operating Hours</label>
                  <input {...register('operating_hours')} className="input-field mt-1.5 tabular-nums" />
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs font-medium text-[#202822]">
                <input
                  type="checkbox"
                  {...register('refrigeration_available')}
                  className="h-4 w-4 accent-[#214E36]"
                />
                Refrigeration / Cold-chain storage available
              </label>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-[#202822]">Password</label>
              <input type="password" {...register('password')} className="input-field mt-1.5" />
              {errors.password && <p className="mt-1 text-xs text-[#B42318]">{errors.password.message}</p>}
            </div>
            <div>
              <label className="block text-xs font-medium text-[#202822]">Confirm Password</label>
              <input
                type="password"
                {...register('confirm_password')}
                className="input-field mt-1.5"
              />
              {errors.confirm_password && (
                <p className="mt-1 text-xs text-[#B42318]">{errors.confirm_password.message}</p>
              )}
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="btn-primary w-full py-2.5 text-sm"
          >
            {submitting ? 'Creating Account...' : 'Create Account'}
          </button>
        </form>

        <p className="mt-5 text-center text-xs text-[#647067]">
          Already registered?{' '}
          <Link to="/login" className="font-medium text-[#214E36] hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
