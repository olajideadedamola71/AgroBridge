export const demoProfilesKey = "agroBridge.demoProfiles";
export const activeDemoProfileIdKey = "agroBridge.demoActiveProfileId";

const legacyDemoProfileKey = "agroBridge.demoProfile";
const demoDataPrefix = "agroBridge.demo";

function isProfileDetails(profile) {
  return (
    profile &&
    typeof profile.name === "string" &&
    typeof profile.email === "string" &&
    (profile.role === "farmer" || profile.role === "buyer")
  );
}

function isStoredProfile(profile) {
  return isProfileDetails(profile) &&
    typeof profile.id === "string" &&
    profile.id.length > 0;
}

function createProfileId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function profileEmailsMatch(first, second) {
  return first.email.trim().toLowerCase() === second.email.trim().toLowerCase();
}

export function readDemoProfiles() {
  let profiles = [];
  let activeProfile = null;

  try {
    const savedProfiles = window.localStorage.getItem(demoProfilesKey);
    const savedActiveProfileId = window.localStorage.getItem(
      activeDemoProfileIdKey,
    );
    const legacyProfileValue = window.localStorage.getItem(
      legacyDemoProfileKey,
    );

    if (savedProfiles) {
      profiles = JSON.parse(savedProfiles);
      if (!Array.isArray(profiles) || !profiles.every(isStoredProfile)) {
        return {
          profiles: [],
          activeProfile: null,
          error: "Saved demo profiles could not be read. Reset the demo data and try again.",
        };
      }
    }

    let migratedProfile = null;
    if (legacyProfileValue) {
      const legacyProfile = JSON.parse(legacyProfileValue);
      if (!isProfileDetails(legacyProfile)) {
        return {
          profiles: [],
          activeProfile: null,
          error: "The saved demo profile could not be read. Reset the demo data and try again.",
        };
      }

      migratedProfile = profiles.find(
        (profile) =>
          (legacyProfile.id && profile.id === legacyProfile.id) ||
          profileEmailsMatch(profile, legacyProfile),
      );
      if (!migratedProfile) {
        migratedProfile = {
          ...legacyProfile,
          id: legacyProfile.id || createProfileId(),
        };
        profiles = [...profiles, migratedProfile];
      }
    }

    const savedActiveProfile = profiles.find(
      (profile) => profile.id === savedActiveProfileId,
    );
    activeProfile =
      savedActiveProfile || migratedProfile || profiles[0] || null;

    const shouldSaveProfiles =
      Boolean(legacyProfileValue) ||
      (!savedProfiles && profiles.length > 0);
    if (shouldSaveProfiles) {
      window.localStorage.setItem(demoProfilesKey, JSON.stringify(profiles));
    }

    if (activeProfile && activeProfile.id !== savedActiveProfileId) {
      window.localStorage.setItem(activeDemoProfileIdKey, activeProfile.id);
    } else if (!activeProfile && savedActiveProfileId) {
      window.localStorage.removeItem(activeDemoProfileIdKey);
    }

    if (legacyProfileValue) {
      window.localStorage.removeItem(legacyDemoProfileKey);
    }

    return { profiles, activeProfile, error: "" };
  } catch {
    return {
      profiles,
      activeProfile,
      error: "Browser storage is unavailable. Demo profiles cannot be loaded or saved.",
    };
  }
}

export function addDemoProfile(profile) {
  const savedData = readDemoProfiles();
  if (savedData.error) return savedData;
  if (!isProfileDetails(profile)) {
    return {
      ...savedData,
      error: "Complete the required profile details before saving.",
    };
  }

  if (
    savedData.profiles.some((savedProfile) =>
      profileEmailsMatch(savedProfile, profile),
    )
  ) {
    return {
      ...savedData,
      error: "This email is already used by another profile. Use a different email.",
    };
  }

  const newProfile = { ...profile, id: createProfileId() };
  const profiles = [...savedData.profiles, newProfile];

  try {
    const previousProfiles = window.localStorage.getItem(demoProfilesKey);
    const previousActiveProfileId = window.localStorage.getItem(
      activeDemoProfileIdKey,
    );
    window.localStorage.setItem(demoProfilesKey, JSON.stringify(profiles));
    try {
      window.localStorage.setItem(activeDemoProfileIdKey, newProfile.id);
    } catch {
      try {
        if (previousProfiles === null) {
          window.localStorage.removeItem(demoProfilesKey);
        } else {
          window.localStorage.setItem(demoProfilesKey, previousProfiles);
        }

        if (previousActiveProfileId === null) {
          window.localStorage.removeItem(activeDemoProfileIdKey);
        } else {
          window.localStorage.setItem(
            activeDemoProfileIdKey,
            previousActiveProfileId,
          );
        }
      } catch {
        return {
          ...savedData,
          error: "Profile storage could not be rolled back. Check browser storage before continuing.",
        };
      }

      return {
        ...savedData,
        error: "The new profile could not be made active. No profile changes were saved.",
      };
    }

    return { profiles, activeProfile: newProfile, error: "" };
  } catch {
    return {
      ...savedData,
      error: "We could not save this demo profile. Check browser storage and try again.",
    };
  }
}

export function activateDemoProfile(profileId) {
  const savedData = readDemoProfiles();
  if (savedData.error) return savedData;

  const activeProfile = savedData.profiles.find(
    (profile) => profile.id === profileId,
  );
  if (!activeProfile) {
    return {
      ...savedData,
      error: "That demo profile could not be found.",
    };
  }

  try {
    window.localStorage.setItem(activeDemoProfileIdKey, activeProfile.id);
    return { ...savedData, activeProfile, error: "" };
  } catch {
    return {
      ...savedData,
      error: "The active demo profile could not be saved. Check browser storage and try again.",
    };
  }
}

export function resetDemoData() {
  try {
    const demoKeys = [];
    for (let index = 0; index < window.localStorage.length; index += 1) {
      const key = window.localStorage.key(index);
      if (key && key.startsWith(demoDataPrefix)) {
        demoKeys.push(key);
      }
    }

    demoKeys.forEach((key) => window.localStorage.removeItem(key));
    return { error: "" };
  } catch {
    return {
      error: "Demo data could not be fully reset. Some entries may already have been removed; check browser storage and try again.",
    };
  }
}
