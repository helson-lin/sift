//go:build darwin

package scanner

import "testing"

func TestShouldIncludeDarwinVolume(t *testing.T) {
	cases := []struct {
		name   string
		vol    string
		flags  uint32
		fsType string
		want   bool
	}{
		{
			name:   "writable external HFS volume",
			vol:    "Oimi",
			flags:  mntLocal,
			fsType: "hfs",
			want:   true,
		},
		{
			name:   "writable external APFS volume",
			vol:    "WorkspaceSSD",
			flags:  mntLocal,
			fsType: "apfs",
			want:   true,
		},
		{
			name:   "mounted read-only quarantined dmg",
			vol:    "CrystalFetch",
			flags:  mntLocal | mntReadOnly | mntQuarantine,
			fsType: "hfs",
			want:   false,
		},
		{
			name:   "mounted read-only dmg without quarantine",
			vol:    "Installer",
			flags:  mntLocal | mntReadOnly,
			fsType: "apfs",
			want:   false,
		},
		{
			name:   "duplicate read-only Macintosh HD mount",
			vol:    "Macintosh HD",
			flags:  mntLocal | mntReadOnly,
			fsType: "apfs",
			want:   false,
		},
		{
			name:   "hidden APFS tmp-mount nobrowse",
			vol:    "tmp-mount-eFruip",
			flags:  mntLocal | mntDontBrowse,
			fsType: "apfs",
			want:   false,
		},
		{
			name:   "hidden APFS Data nobrowse",
			vol:    "Data",
			flags:  mntLocal | mntDontBrowse,
			fsType: "apfs",
			want:   false,
		},
		{
			name:   "optical cd9660 volume",
			vol:    "ISOImage",
			flags:  mntLocal,
			fsType: "cd9660",
			want:   false,
		},
		{
			name:   "network smbfs volume",
			vol:    "Share",
			flags:  0,
			fsType: "smbfs",
			want:   false,
		},
		{
			name:   "dot-prefixed volume name",
			vol:    ".timemachine",
			flags:  mntLocal,
			fsType: "apfs",
			want:   false,
		},
		{
			name:   "skipped system recovery volume name",
			vol:    "Recovery",
			flags:  mntLocal,
			fsType: "apfs",
			want:   false,
		},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			if got := shouldIncludeDarwinVolume(tc.vol, tc.flags, tc.fsType); got != tc.want {
				t.Fatalf("shouldIncludeDarwinVolume(%q, 0x%x, %q) = %v, want %v", tc.vol, tc.flags, tc.fsType, got, tc.want)
			}
		})
	}

	gotC := cStringInt8([]int8{'a', 'p', 'f', 's', 0, 'x'})
	if gotC != "apfs" {
		t.Fatalf("cStringInt8 = %q, want %q", gotC, "apfs")
	}
}

func TestListDisksExcludesHiddenAndReadOnlyMounts(t *testing.T) {
	disks := ListDisks()
	if len(disks) == 0 {
		t.Fatal("expected at least the root system disk")
	}
	if !disks[0].IsSystem || disks[0].ScanTarget != SmartCheckupVirtualPath {
		t.Fatalf("unexpected first disk: %+v", disks[0])
	}
	for _, d := range disks[1:] {
		if d.TotalBytes <= 0 {
			t.Fatalf("expected non-zero size for volume %+v", d)
		}
		if d.IsSystem {
			t.Fatalf("unexpected extra system disk: %+v", d)
		}
		if skippedMacVolumes[d.Name] {
			t.Fatalf("unexpected skipped volume in ListDisks: %+v", d)
		}
	}
}
