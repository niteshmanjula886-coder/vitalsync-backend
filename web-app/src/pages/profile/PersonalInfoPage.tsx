import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Camera, Save, Trash2 } from 'lucide-react';
import {
  Button,
  Card,
  PageHeader,
  SectionHeader,
  SelectInput,
  TextInput,
  useToast,
} from '../../components/ui';
import { UserAvatar } from '../../components/UserAvatar';
import { profileService } from '../../services';
import { useAuthStore } from '../../store/AuthContext';
import {
  extractApiError,
  getDisplayName,
  resolveBackendAssetUrl,
} from '../../utils/helpers';

export function PersonalInfoPage() {
  const { user, refreshUserBundle } = useAuthStore();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState(user?.full_name || user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [dob, setDob] = useState(user?.dob || '');
  const [age, setAge] = useState(user?.age ? String(user.age) : '');
  const [gender, setGender] = useState(user?.gender || 'Male');
  const [height, setHeight] = useState(user?.height ? String(user.height) : '');
  const [weight, setWeight] = useState(user?.weight ? String(user.weight) : '');
  const [activityLevel, setActivityLevel] = useState(user?.activity_level || 'Moderate');

  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadPct, setUploadPct] = useState(0);

  useEffect(() => {
    if (!user) return;
    setFullName(user.full_name || user.name || '');
    setPhone(user.phone || '');
    setDob(user.dob || '');
    setAge(user.age ? String(user.age) : '');
    setGender(user.gender || 'Male');
    setHeight(user.height ? String(user.height) : '');
    setWeight(user.weight ? String(user.weight) : '');
    setActivityLevel(user.activity_level || 'Moderate');
  }, [user]);

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user?.email) return;

    setUploading(true);
    setUploadPct(0);
    try {
      const res = await profileService.uploadAvatar(
        { user_id: user.id, email: user.email },
        file,
        (pct) => setUploadPct(pct)
      );
      if (res.success) {
        showToast({ title: 'Profile photo updated', tone: 'success' });
        await refreshUserBundle();
      } else {
        showToast({ title: res.message || 'Avatar upload failed', tone: 'error' });
      }
    } catch (err) {
      showToast({ title: extractApiError(err, 'Avatar upload failed'), tone: 'error' });
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleRemoveAvatar = async () => {
    if (!user?.email) return;
    setSaving(true);
    try {
      const res = await profileService.updateProfile({
        user_id: user.id,
        email: user.email,
        clear_profile_image: true,
      });
      if (res.data.success) {
        showToast({ title: 'Profile photo removed', tone: 'success' });
        await refreshUserBundle();
      }
    } catch (err) {
      showToast({ title: extractApiError(err, 'Could not remove photo'), tone: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.email) return;
    if (!fullName.trim()) {
      showToast({ title: 'Full name cannot be empty', tone: 'error' });
      return;
    }

    setSaving(true);
    try {
      const res = await profileService.updateProfile({
        user_id: user.id,
        email: user.email,
        name: fullName.trim(),
        full_name: fullName.trim(),
        phone: phone.trim() || undefined,
        dob: dob.trim() || undefined,
        age: age ? Number(age) : undefined,
        gender,
        height: height ? Number(height) : undefined,
        weight: weight ? Number(weight) : undefined,
        activity_level: activityLevel,
      });
      if (res.data.success) {
        showToast({ title: 'Personal information updated', tone: 'success' });
        await refreshUserBundle();
      } else {
        showToast({ title: res.data.message || 'Update failed', tone: 'error' });
      }
    } catch (err) {
      showToast({ title: extractApiError(err, 'Failed to save profile'), tone: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const avatarSrc = resolveBackendAssetUrl(
    user?.avatar_url || user?.profile_image_url || user?.image_url || user?.profile_image
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Personal Information & Avatar"
        subtitle="Manage your profile photo, contact info, and biometric parameters"
        onBack={() => navigate('/profile')}
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="space-y-4 flex flex-col items-center text-center">
          <UserAvatar user={user} sizeClass="w-28 h-28 rounded-3xl text-3xl border-2" />

          <div>
            <h3 className="font-bold text-base">{getDisplayName(user)}</h3>
            <p className="text-xs text-[var(--vs-text-muted)]">{user?.email}</p>
          </div>

          <div className="flex flex-wrap justify-center gap-2 w-full pt-2">
            <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--vs-primary)] text-white text-xs font-semibold cursor-pointer hover:opacity-90">
              <Camera className="w-4 h-4" />
              {uploading ? `Uploading ${uploadPct}%...` : 'Upload Photo'}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => void handleAvatarChange(e)}
                className="hidden"
                disabled={uploading}
              />
            </label>
            {avatarSrc && (
              <Button
                size="sm"
                variant="outline"
                leftIcon={<Trash2 className="w-4 h-4" />}
                onClick={() => void handleRemoveAvatar()}
                disabled={saving}
              >
                Remove
              </Button>
            )}
          </div>
          <p className="text-[11px] text-[var(--vs-text-muted)]">JPEG, PNG, or WEBP up to 5 MB</p>
        </Card>

        <Card className="lg:col-span-2">
          <form onSubmit={handleSubmit} className="space-y-4">
            <SectionHeader title="Profile & Biometrics" />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <TextInput
                label="Full Name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
              />
              <TextInput
                label="Phone Number"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 ..."
              />
              <TextInput
                label="Date of Birth"
                type="date"
                value={dob}
                onChange={(e) => setDob(e.target.value)}
              />
              <TextInput
                label="Age"
                type="number"
                min={10}
                max={115}
                value={age}
                onChange={(e) => setAge(e.target.value)}
              />
              <SelectInput
                label="Gender"
                value={gender}
                onChange={(e) => setGender(e.target.value)}
                options={[
                  { value: 'Male', label: 'Male' },
                  { value: 'Female', label: 'Female' },
                  { value: 'Other', label: 'Other' },
                ]}
              />
              <SelectInput
                label="Activity Level"
                value={activityLevel}
                onChange={(e) => setActivityLevel(e.target.value)}
                options={[
                  { value: 'Sedentary', label: 'Sedentary' },
                  { value: 'Light', label: 'Lightly Active' },
                  { value: 'Moderate', label: 'Moderately Active' },
                  { value: 'Active', label: 'Very Active' },
                ]}
              />
              <TextInput
                label="Height (cm)"
                type="number"
                min={50}
                max={260}
                step="0.1"
                value={height}
                onChange={(e) => setHeight(e.target.value)}
              />
              <TextInput
                label="Weight (kg)"
                type="number"
                min={20}
                max={350}
                step="0.1"
                value={weight}
                onChange={(e) => setWeight(e.target.value)}
              />
            </div>

            <div className="flex justify-end pt-2">
              <Button type="submit" leftIcon={<Save className="w-4 h-4" />} loading={saving}>
                Save Changes
              </Button>
            </div>
          </form>
        </Card>
      </div>
    </div>
  );
}
