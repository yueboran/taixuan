"""Export only module source/resources, never host settings or generated jobs."""
import argparse
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path, required=True)
    parser.add_argument('--frontend', type=Path)
    parser.add_argument('--studio', type=Path)
    args = parser.parse_args()
    backend = Path(__file__).resolve().parent
    roots = [(backend, 'backend/open_slide')]
    if args.frontend:
        if not (args.frontend / 'index.ts').is_file():
            parser.error('--frontend must point to the html-generation feature directory')
        roots.append((args.frontend.resolve(), 'frontend/html-generation'))
    files = []
    extensions = {'.py', '.toml', '.md', '.txt', '.js', '.css', '.html', '.ts', '.tsx'}
    for root, destination in roots:
        for file in sorted(root.rglob('*')):
            relative = file.relative_to(root)
            if file.is_file() and file.suffix in extensions and not any(part.startswith('.') or part in {'__pycache__', 'build', 'dist', 'node_modules'} or part.endswith('.egg-info') for part in relative.parts):
                files.append((file, f'{destination}/{relative.as_posix()}'))
    if args.studio:
        for name in ('package.json', 'pnpm-lock.yaml', 'open-slide.config.ts', 'tsconfig.json', '.npmrc', 'host.cjs', 'save-safety.cjs', 'README.md'):
            file = args.studio / name
            if not file.is_file(): parser.error(f'Studio source missing: {name}')
            files.append((file, f'apps/open-slide-studio/{name}'))
    args.output.parent.mkdir(parents=True, exist_ok=True)
    with ZipFile(args.output, 'w', ZIP_DEFLATED) as archive:
        for file, name in files:
            archive.write(file, name)
    print(f'{args.output.resolve()} ({len(files)} source/resource files)')


if __name__ == '__main__':
    main()
