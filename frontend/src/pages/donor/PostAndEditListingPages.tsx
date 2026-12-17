import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { FoodListingForm } from '@/components/forms/FoodListingForm';
import { dataService } from '@/services/data/dataService';
import type { FoodListing } from '@/types/domain';
import { ErrorState, LoadingSkeleton } from '@/components/common/StatesAndDialogs';

export function PostSurplusPage() {
  const navigate = useNavigate();

  return (
    <DashboardLayout
      title="Post Surplus Food"
      subtitle="Provide accurate food details, handling declarations, and pickup window."
    >
      <div className="mx-auto max-w-4xl">
        <FoodListingForm onSuccess={(saved) => navigate(`/donor/listings/${saved.id}`)} />
      </div>
    </DashboardLayout>
  );
}

export function EditListingPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [listing, setListing] = useState<FoodListing | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!id) return;
    dataService
      .getListingById(id)
      .then((res) => {
        if (!res) setError('Food listing not found.');
        else setListing(res);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [id]);

  return (
    <DashboardLayout
      title="Edit Surplus Listing"
      subtitle="Critical food details cannot be modified after a reservation is locked."
    >
      <div className="mx-auto max-w-4xl">
        {loading && <LoadingSkeleton rows={3} />}
        {!loading && error && <ErrorState message={error} />}
        {!loading && listing && (
          <>
            {['reserved', 'collected', 'completed'].includes(listing.status) ? (
              <ErrorState
                title={`Listing is ${listing.status}`}
                message="Critical food details cannot be edited once a listing is reserved, collected, or completed. Cancel any active reservation safely first."
              />
            ) : (
              <FoodListingForm
                existingListing={listing}
                onSuccess={(saved) => navigate(`/donor/listings/${saved.id}`)}
              />
            )}
          </>
        )}
      </div>
    </DashboardLayout>
  );
}

