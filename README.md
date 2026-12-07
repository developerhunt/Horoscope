# Tamil Jathagam

To run locally, install Node 22 and Python 3.12 with venv support. From the repository root run:

```sh
npm install
npm run dev
```

The first start installs the chart API dependencies into .venv, including the DE421 kernel. Allow the install to finish. The terminal prints the UI address once the API is ready. For a built preview, run npm run build followed by npm run preview.

For hosting, build the included Dockerfile and expose the PORT environment variable (default 8080). The container serves the built UI and the FastAPI chart endpoint from the same origin. A host that serves only the dist directory also needs a reverse proxy for /api pointing to the Python backend.
