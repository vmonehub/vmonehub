import subprocess
import hashlib
import sys

target1 = '32e88ff61b69a279a1d88819521be1a6986c11ec79b3f75ee0d72a0bbe258c8f'
target2 = '5986a380ff79e08ccee67f0c27a2499af1612032c5c4acbe2b0a4bc5d3780061'
target3 = 'fb0a60898c45040b8754aa737e06047cea2d0e7bec0fdc26a7900ce13659b5a9'

# Get all reachable and unreachable objects
cmd = "git rev-list --objects --all"
print("Getting rev-list...")
out = subprocess.check_output(cmd, shell=True, text=True)
blobs = [line.split()[0] for line in out.strip().split('\n') if line]

cmd = "git fsck --full --unreachable"
print("Getting fsck...")
try:
    out2 = subprocess.check_output(cmd, shell=True, text=True, stderr=subprocess.STDOUT)
    for line in out2.strip().split('\n'):
        if line.startswith('unreachable blob'):
            blobs.append(line.split()[2])
except:
    pass

blobs = list(set(blobs))
print(f"Checking {len(blobs)} objects...")

# Batch cat-file
p = subprocess.Popen(['git', 'cat-file', '--batch'], stdin=subprocess.PIPE, stdout=subprocess.PIPE)

found_any = False
for b in blobs:
    p.stdin.write(f"{b}\n".encode())
    p.stdin.flush()
    
    header = p.stdout.readline().decode().strip()
    if header.endswith(' missing'):
        continue
    parts = header.split()
    obj_type = parts[1]
    size = int(parts[2])
    content = p.stdout.read(size)
    p.stdout.read(1) # newline
    
    if obj_type == 'blob':
        sha256 = hashlib.sha256(content).hexdigest()
        if sha256 == target1:
            print(f"FOUND successful checksum in blob: {b}")
            found_any = True
        elif sha256 == target2:
            print(f"FOUND rolled-back checksum in blob: {b}")
            found_any = True
        elif sha256 == target3:
            print(f"FOUND current file checksum in blob: {b}")
            found_any = True
            
p.stdin.close()
p.wait()

if not found_any:
    print("Neither checksum found in any git blob.")
