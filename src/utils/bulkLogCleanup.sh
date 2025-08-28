#!/bin/bash

# Bulk cleanup script for removing console.log statements
# This script systematically removes logging that could expose sensitive data

echo "Starting bulk cleanup of console statements..."

# Remove console.log statements (keep structure for manual review)
find src -name "*.tsx" -o -name "*.ts" | grep -v node_modules | while read file; do
    # Remove console.log, console.info, console.warn, console.debug
    sed -i.bak 's/console\.log([^;]*);*//g' "$file"
    sed -i.bak 's/console\.info([^;]*);*//g' "$file"
    sed -i.bak 's/console\.warn([^;]*);*//g' "$file"
    sed -i.bak 's/console\.debug([^;]*);*//g' "$file"
    
    # Replace console.error with generic messages
    sed -i.bak 's/console\.error([^;]*);*/\/\/ Error handled silently/g' "$file"
    
    # Remove backup files
    rm -f "$file.bak"
done

echo "Bulk cleanup completed"