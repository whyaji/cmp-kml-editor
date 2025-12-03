import { NextRequest, NextResponse } from 'next/server';
import { getDbPool } from '@/lib/db';
import { authenticateRequest } from '@/lib/authMiddleware';

export async function GET(request: NextRequest) {
  // Authenticate request
  const authResult = await authenticateRequest(request);
  if (!authResult.success) {
    return authResult.response;
  }

  // User is authenticated, proceed with the request
  try {
    const searchParams = request.nextUrl.searchParams;
    const estate = searchParams.get('estate');
    const afdeling = searchParams.get('afdeling');
    const block = searchParams.get('block');

    // Validate required parameters
    if (!estate || !afdeling || !block) {
      return NextResponse.json(
        { success: false, message: 'estate, afdeling, and block parameters are required' },
        { status: 400 }
      );
    }

    const pool = getDbPool();
    const [rows] = await pool.execute(
      'SELECT * FROM blok_plot_kml_2 WHERE estate = ? AND afdeling = ? AND block = ?',
      [estate, afdeling, block]
    );

    return NextResponse.json({
      success: true,
      message: 'Data retrieved successfully',
      data: rows,
    });
  } catch (error) {
    console.error('Block cord error:', error);
    return NextResponse.json({ success: false, message: 'Internal server error' }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  // Authenticate request
  const authResult = await authenticateRequest(request);
  if (!authResult.success) {
    return authResult.response;
  }

  // User is authenticated, proceed with the request
  try {
    const body = await request.json();
    const { coordinates, deletedIds } = body;

    // Validate required parameters
    if (!coordinates || !Array.isArray(coordinates)) {
      return NextResponse.json(
        { success: false, message: 'coordinates array is required' },
        { status: 400 }
      );
    }

    // Validate each coordinate
    for (const coord of coordinates) {
      if (
        !coord.id ||
        typeof coord.lat !== 'number' ||
        typeof coord.lon !== 'number' ||
        isNaN(coord.lat) ||
        isNaN(coord.lon)
      ) {
        return NextResponse.json(
          { success: false, message: 'Each coordinate must have id, lat, and lon (numbers)' },
          { status: 400 }
        );
      }
    }

    // Validate deletedIds if provided
    if (deletedIds !== undefined) {
      if (!Array.isArray(deletedIds)) {
        return NextResponse.json(
          { success: false, message: 'deletedIds must be an array' },
          { status: 400 }
        );
      }
    }

    const pool = getDbPool();
    const connection = await pool.getConnection();

    try {
      await connection.beginTransaction();

      let updatedCount = 0;
      let deletedCount = 0;

      // Update each coordinate
      if (coordinates.length > 0) {
        for (const coord of coordinates) {
          await connection.execute(
            'UPDATE blok_plot_kml_2 SET lat = ?, lon = ?, updated_at = NOW() WHERE id = ?',
            [coord.lat, coord.lon, coord.id]
          );
          updatedCount++;
        }
      }

      // Delete removed coordinates
      if (deletedIds && deletedIds.length > 0) {
        const placeholders = deletedIds.map(() => '?').join(',');
        const [result] = await connection.execute(
          `DELETE FROM blok_plot_kml_2 WHERE id IN (${placeholders})`,
          deletedIds
        );
        deletedCount = (result as any).affectedRows || 0;
      }

      await connection.commit();

      const messages = [];
      if (updatedCount > 0) messages.push(`updated ${updatedCount} coordinate(s)`);
      if (deletedCount > 0) messages.push(`deleted ${deletedCount} coordinate(s)`);

      return NextResponse.json({
        success: true,
        message: `Successfully ${messages.join(' and ')}`,
        data: { updatedCount, deletedCount },
      });
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  } catch (error) {
    console.error('Update block cord error:', error);
    return NextResponse.json({ success: false, message: 'Internal server error' }, { status: 500 });
  }
}
