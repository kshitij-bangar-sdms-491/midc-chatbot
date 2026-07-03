import re

with open('app.py', 'r') as f:
    content = f.read()

# Find the old function and replace with new one
old_func = '''def upload_to_s3(file_bytes, filename):
    """Upload file to S3 and return URL."""
    if not USE_S3 or s3_client is None:
        print("⚠️ S3 not available")
        return None
    
    try:
        unique_id = uuid.uuid4().hex[:8]
        date_path = datetime.now().strftime('%Y/%m/%d')
        s3_key = f"midc-documents/{date_path}/{unique_id}_{filename}"
        
        print(f"📤 Uploading to S3: {s3_key}")
        
        # Upload WITHOUT ACL (bucket policy handles public access)
        s3_client.upload_fileobj(
            io.BytesIO(file_bytes),
            AWS_BUCKET,
            s3_key,
            ExtraArgs={
                'ContentType': 'application/pdf'
                # Removed: 'ACL': 'public-read'
            }
        )
        
        url = f"https://{AWS_BUCKET}.s3.{AWS_REGION}.amazonaws.com/{s3_key}"
        print(f"✅ Uploaded to S3: {url}")
        return url
    except Exception as e:
        print(f"❌ S3 upload error: {e}")
        return None'''

# Check if the old function exists
if 'def upload_to_s3(file_bytes, filename):' in content:
    # Find the function start and end
    lines = content.split('\n')
    new_lines = []
    i = 0
    while i < len(lines):
        if 'def upload_to_s3(file_bytes, filename):' in lines[i]:
            # Skip until we find the return or end of function
            new_lines.append('def upload_to_s3(file_bytes, filename):')
            new_lines.append('    """Upload file to S3 and return URL - WITHOUT ACL"""')
            new_lines.append('    if not USE_S3 or s3_client is None:')
            new_lines.append('        print("⚠️ S3 not available")')
            new_lines.append('        return None')
            new_lines.append('    ')
            new_lines.append('    try:')
            new_lines.append('        unique_id = uuid.uuid4().hex[:8]')
            new_lines.append('        date_path = datetime.now().strftime("%Y/%m/%d")')
            new_lines.append('        s3_key = f"midc-documents/{date_path}/{unique_id}_{filename}"')
            new_lines.append('        ')
            new_lines.append('        print(f"📤 Uploading to S3: {s3_key}")')
            new_lines.append('        ')
            new_lines.append('        # Upload WITHOUT ACL (bucket policy handles public access)')
            new_lines.append('        s3_client.upload_fileobj(')
            new_lines.append('            io.BytesIO(file_bytes),')
            new_lines.append('            AWS_BUCKET,')
            new_lines.append('            s3_key,')
            new_lines.append('            ExtraArgs={')
            new_lines.append('                "ContentType": "application/pdf"')
            new_lines.append('            }')
            new_lines.append('        )')
            new_lines.append('        ')
            new_lines.append('        url = f"https://{AWS_BUCKET}.s3.{AWS_REGION}.amazonaws.com/{s3_key}"')
            new_lines.append('        print(f"✅ Uploaded to S3: {url}")')
            new_lines.append('        return url')
            new_lines.append('    except Exception as e:')
            new_lines.append('        print(f"❌ S3 upload error: {e}")')
            new_lines.append('        return None')
            new_lines.append('    ')
            # Skip old function body
            i += 1
            while i < len(lines) and not lines[i].strip().startswith('def '):
                i += 1
            continue
        else:
            new_lines.append(lines[i])
        i += 1
    
    with open('app.py', 'w') as f:
        f.write('\n'.join(new_lines))
    print("✅ upload_to_s3 function updated!")
else:
    print("⚠️ Function not found")
