/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef } from 'react';
import * as d3 from 'd3';
import { Workspace, WorkspaceBridge } from '../types';

interface WorkspaceNetworkGraphProps {
  workspaces: Workspace[];
  bridges: WorkspaceBridge[];
  onSelectWorkspace?: (ws: Workspace) => void;
}

interface NodeDatum extends d3.SimulationNodeDatum {
  id: string;
  name: string;
  region: string;
  x?: number;
  y?: number;
}

interface LinkDatum extends d3.SimulationLinkDatum<NodeDatum> {
  id: string;
  source: string | NodeDatum;
  target: string | NodeDatum;
  bridgeType: string;
}

export const WorkspaceNetworkGraph: React.FC<WorkspaceNetworkGraphProps> = ({
  workspaces,
  bridges,
  onSelectWorkspace,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    if (!svgRef.current) return;

    const width = 700;
    const height = 400;

    const svg = d3.select(svgRef.current);
    svg.selectAll('*').remove();

    // Append title for screen readers
    svg.append('title').text('Workspace Network Mesh Topology Graph');

    const container = svg.append('g');

    // Add zoom behavior
    const zoom = d3.zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.5, 3])
      .on('zoom', (event) => {
        container.attr('transform', event.transform);
      });

    svg.call(zoom);

    // Prepare nodes and links
    const nodes: NodeDatum[] = workspaces.map((w) => ({
      id: w.id,
      name: w.name,
      region: w.region,
    }));

    const links: LinkDatum[] = bridges.map((b) => ({
      id: b.id,
      source: b.sourceWorkspaceId,
      target: b.targetWorkspaceId,
      bridgeType: b.bridgeType,
    }));

    // Force simulation
    const simulation = d3.forceSimulation<NodeDatum>(nodes)
      .force('link', d3.forceLink<NodeDatum, LinkDatum>(links).id((d) => d.id).distance(120))
      .force('charge', d3.forceManyBody().strength(-300))
      .force('center', d3.forceCenter(width / 2, height / 2));

    // Draw links
    const link = container.append('g')
      .selectAll('line')
      .data(links)
      .join('line')
      .attr('stroke', '#6366f1')
      .attr('stroke-opacity', 0.6)
      .attr('stroke-width', 2.5);

    // Draw link labels
    const linkLabels = container.append('g')
      .selectAll('text')
      .data(links)
      .join('text')
      .text((d) => d.bridgeType.replace(/_/g, ' '))
      .attr('font-size', '9px')
      .attr('fill', '#64748b')
      .attr('text-anchor', 'middle');

    // Draw node groups
    const node = container.append('g')
      .selectAll<SVGGElement, NodeDatum>('g')
      .data(nodes)
      .join('g')
      .call(
        d3.drag<SVGGElement, NodeDatum>()
          .on('start', (event: any, d: any) => {
            if (!event.active) simulation.alphaTarget(0.3).restart();
            d.fx = d.x;
            d.fy = d.y;
          })
          .on('drag', (event: any, d: any) => {
            d.fx = event.x;
            d.fy = event.y;
          })
          .on('end', (event: any, d: any) => {
            if (!event.active) simulation.alphaTarget(0);
            d.fx = null;
            d.fy = null;
          }) as any
      );

    // Node circles
    node.append('circle')
      .attr('r', 24)
      .attr('fill', '#4f46e5')
      .attr('stroke', '#ffffff')
      .attr('stroke-width', 3)
      .attr('class', 'cursor-pointer shadow-md hover:fill-indigo-700 transition-colors');

    // Node text labels
    node.append('text')
      .text((d) => d.name)
      .attr('x', 0)
      .attr('y', 38)
      .attr('text-anchor', 'middle')
      .attr('font-size', '11px')
      .attr('font-weight', '600')
      .attr('fill', 'currentColor')
      .attr('class', 'text-slate-800 dark:text-slate-200');

    node.append('text')
      .text((d) => d.region)
      .attr('x', 0)
      .attr('y', 52)
      .attr('text-anchor', 'middle')
      .attr('font-size', '9px')
      .attr('fill', '#64748b');

    simulation.on('tick', () => {
      link
        .attr('x1', (d: any) => d.source.x)
        .attr('y1', (d: any) => d.source.y)
        .attr('x2', (d: any) => d.target.x)
        .attr('y2', (d: any) => d.target.y);

      linkLabels
        .attr('x', (d: any) => (d.source.x + d.target.x) / 2)
        .attr('y', (d: any) => (d.source.y + d.target.y) / 2 - 6);

      node
        .attr('transform', (d: any) => `translate(${d.x}, ${d.y})`);
    });

    return () => {
      simulation.stop();
    };
  }, [workspaces, bridges]);

  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-6 shadow-xs flex flex-col items-center">
      <div className="w-full flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800 mb-2">
        <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">Workspace Network Mesh Topology</h3>
        <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400">Interactive D3.js Force Simulation</span>
      </div>
      <svg
        ref={svgRef}
        viewBox="0 0 700 400"
        role="img"
        aria-label="Interactive workspace network mesh topology graph showing connected workspaces and bridge pipelines"
        className="w-full h-[320px] sm:h-[380px] select-none"
      />
      <div className="text-[11px] text-slate-500 dark:text-slate-400 text-center font-mono pt-2">
        Drag nodes to rearrange mesh topology · Scroll to zoom
      </div>
    </div>
  );
};
