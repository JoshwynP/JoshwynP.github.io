import rasterio,numpy as np,os,json
from rasterio.windows import from_bounds,Window
from rasterio.enums import Resampling
from pyproj import Transformer
os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR')
T=Transformer.from_crs(4326,3979,always_xy=True)
B='https://canelevation-dem.s3.ca-central-1.amazonaws.com/'
def tile(path,x0,y1,x1,y0,res,kind=Resampling.average):
    """raster for bounds x0..x1,y0..y1 at res, nan where missing/outside"""
    W,H=round((x1-x0)/res),round((y1-y0)/res);out=np.full((H,W),np.nan,'f4')
    with rasterio.open(path) as r:
        b=r.bounds;ax,bx=max(x0,b.left),min(x1,b.right);ay,by=max(y0,b.bottom),min(y1,b.top)
        if ax>=bx or ay>=by: return out
        i0,i1=round((ax-x0)/res),round((bx-x0)/res);j0,j1=round((y1-by)/res),round((y1-ay)/res)
        if i1<=i0 or j1<=j0: return out
        out[j0:j1,i0:i1]=r.read(1,window=from_bounds(ax,ay,bx,by,r.transform),out_shape=(j1-j0,i1-i0),masked=True,resampling=kind).filled(np.nan)
    return out
def lidar(x0,y1,x1,y0,res,what='dtm',tiles=('2_3','3_3')):
    a=None
    for t in tiles:
        q=tile(f'{B}hrdem-mosaic-2m/{t}-mosaic-2m-{what}.tif',x0,y1,x1,y0,res)
        a=q if a is None else np.where(np.isnan(a),q,a)
    return a
def coarse(x0,y1,x1,y0,res): return tile(f'{B}mrdem-30/mrdem-30-dtm.tif',x0,y1,x1,y0,res,Resampling.cubic if res<30 else Resampling.average)
